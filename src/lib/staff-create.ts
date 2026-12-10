import "server-only";
import { db } from "@/lib/db";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { accessFor, subscriptionRowFrom } from "@/lib/billing/access";
import { planByKey } from "@/lib/plans";
import { toE164 } from "@/lib/phone";
import { validateNewStaff, type NewStaffInput } from "@/lib/staff-form";
import { ROLE_LABELS } from "@/lib/workspace-types";
import type { StaffRole } from "@/lib/staff-types";
import { resolveAccess } from "@/lib/staff-access";
import type { Viewer } from "@/lib/staff-data";

type Result =
  | { ok: true; member: { id: string; name: string; email: string; roleLabel: string } }
  | { ok: false; status: 400 | 403 | 409 | 500; error: string; fieldErrors?: Record<string, string> };

/**
 * Adds a team member with their own login. The owner or an administrator sets the email, phone and a
 * first password; the person signs in with them straight away (the email is marked confirmed).
 *
 * Order: check the details and the plan's staff limit, create the Supabase login, then create the
 * profile, the clinic membership, access to every active branch and (for doctors) the doctor profile in
 * one transaction. If that transaction fails, the new login is deleted again, so no half-made account
 * is left behind.
 */
export async function createStaffAccount(workspaceId: number, viewer: Viewer, input: NewStaffInput): Promise<Result> {
  const fieldErrors = validateNewStaff(input);
  if (Object.keys(fieldErrors).length > 0) return { ok: false, status: 400, error: "Some details need fixing.", fieldErrors };

  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim().replace(/\s+/g, " ");
  const phone = toE164(input.phoneCountry, input.phone);
  if (!phone) return { ok: false, status: 400, error: "Some details need fixing.", fieldErrors: { phone: "Enter a valid phone number." } };
  const role = input.role as StaffRole;

  // Work out the access before any login is made, so a refused permission leaves nothing behind.
  const granted = await resolveAccess(workspaceId, viewer, role, { customRoleId: input.customRoleId, permissions: input.permissions });
  if (!granted.ok) return { ok: false, status: granted.status === 404 ? 400 : 403, error: granted.error };

  // The plan's staff limit, not counting doctors. The free trial has no limits.
  const [subscription, workspace, activeStaff, existing] = await Promise.all([
    db.subscription.findUnique({ where: { workspaceId }, select: { plan: true, status: true, currentPeriodEnd: true } }),
    db.workspace.findUnique({ where: { id: workspaceId }, select: { createdAt: true } }),
    db.membership.count({ where: { workspaceId, status: "ACTIVE", role: { not: "DOCTOR" } } }),
    db.profile.findUnique({ where: { email }, select: { id: true, memberships: { where: { workspaceId }, select: { id: true } } } }),
  ]);
  const access = accessFor({ subscription: subscriptionRowFrom(subscription), createdAt: workspace?.createdAt ?? new Date(), now: new Date() });
  if (!access.unlimited) {
    const plan = planByKey(access.planKey);
    if (plan.staffLimit !== null && activeStaff >= plan.staffLimit) {
      return { ok: false, status: 409, error: `Your ${plan.name} plan allows ${plan.staffLimit} staff ${plan.staffLimit === 1 ? "login" : "logins"}, not counting doctors. Upgrade the plan to add more people.` };
    }
  }

  if (existing) {
    return existing.memberships.length > 0
      ? { ok: false, status: 409, error: "This person is already in your team.", fieldErrors: { email: "Already in your team." } }
      : {
          ok: false,
          status: 409,
          error: "This email already has a Swwasth OS account. Use a different email for their work login.",
          fieldErrors: { email: "Already used by another account." },
        };
  }

  let admin: ReturnType<typeof supabaseAdmin>;
  try {
    admin = supabaseAdmin();
  } catch {
    return {
      ok: false,
      status: 500,
      error: "Adding team members is not set up yet: the server needs the Supabase service role key (SUPABASE_SERVICE_ROLE_KEY).",
    };
  }
  const [firstName, ...rest] = fullName.split(" ");
  const created = await admin.auth.admin.createUser({
    email,
    password: input.password,
    email_confirm: true,
    user_metadata: { full_name: fullName, first_name: firstName, last_name: rest.join(" "), phone, added_by_clinic: true },
  });
  if (created.error || !created.data.user) {
    const message = created.error?.message ?? "";
    if (created.error?.code === "email_exists" || /already|registered|exists/i.test(message)) {
      return {
        ok: false,
        status: 409,
        error: "This email already has a Swwasth OS login. Use a different email for their work login.",
        fieldErrors: { email: "Already used by another login." },
      };
    }
    return { ok: false, status: 500, error: "The login could not be created. Try again in a moment." };
  }
  const userId = created.data.user.id;

  try {
    const memberId = await db.$transaction(async (tx) => {
      await tx.profile.create({ data: { id: userId, email, fullName, phone } });
      const membership = await tx.membership.create({
        data: {
          workspaceId,
          profileId: userId,
          role,
          status: "ACTIVE",
          permissions: granted.permissions,
          customRoleId: granted.customRoleId,
          department: input.department.trim() || null,
          // They join a clinic that is already set up, so there is no setup wizard for them.
          onboardedAt: new Date(),
        },
        select: { id: true },
      });
      const outlets = await tx.outlet.findMany({ where: { workspaceId, archivedAt: null }, select: { id: true } });
      if (outlets.length > 0) {
        await tx.membershipOutlet.createMany({ data: outlets.map((o) => ({ workspaceId, membershipId: membership.id, outletId: o.id })) });
      }
      if (role === "DOCTOR") {
        await tx.doctorProfile.create({ data: { workspaceId, membershipId: membership.id, speciality: input.speciality.trim() } });
      }
      return membership.id;
    });
    return { ok: true, member: { id: memberId, name: fullName, email, roleLabel: ROLE_LABELS[role] ?? role } };
  } catch {
    // Undo the login so the email can be used again.
    await admin.auth.admin.deleteUser(userId).catch(() => undefined);
    return { ok: false, status: 500, error: "The team member could not be saved. Nothing was created. Try again." };
  }
}
