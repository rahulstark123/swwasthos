import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { toE164 } from "@/lib/phone";
import { validateStaffDetails, type StaffDetailsInput } from "@/lib/staff-form";
import type { StaffRole } from "@/lib/staff-types";
import { resolveAccess } from "@/lib/staff-access";
import { canEditMember, setMemberStatus, type Viewer } from "@/lib/staff-data";
import type { StaffStatus } from "@/lib/staff-types";
import { ALL_PERMISSIONS, type Permission } from "@/lib/permissions";

export type StaffChangeResult =
  | { ok: true }
  | { ok: false; status: 400 | 403 | 404 | 409; error: string; fieldErrors?: Record<string, string> };

const BLOCKED_BY_HISTORY = "This person has visits, bills or notes on record, so they cannot be changed this way. Deactivate them instead.";

/** A Prisma error that means a row still points at this one (a foreign key that blocks the change). */
function isBlockedByRecords(err: unknown) {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003";
}

function findTarget(workspaceId: number, membershipId: string) {
  return db.membership.findFirst({
    where: { id: membershipId, workspaceId },
    include: { doctor: { select: { id: true } }, profile: { select: { id: true, fullName: true } } },
  });
}

/** The member the viewer may change, or the reason they may not. */
async function targetFor(workspaceId: number, viewer: Viewer, membershipId: string) {
  const target = await findTarget(workspaceId, membershipId);
  if (!target) return { error: { ok: false as const, status: 404 as const, error: "That team member could not be found." } };
  if (target.profileId === viewer.profileId) {
    return { error: { ok: false as const, status: 403 as const, error: "Change your own details on your profile." } };
  }
  if (!canEditMember(viewer, { role: target.role, profileId: target.profileId })) {
    const error =
      target.role === "OWNER"
        ? "Only the clinic owner can change the owner."
        : target.role === "ADMIN"
          ? "Only the clinic owner or an administrator can change an administrator."
          : "You need the Team permission to change team members.";
    return { error: { ok: false as const, status: 403 as const, error } };
  }
  return { target };
}

/**
 * Changes a team member's name, phone, role, department, speciality and access. The email and password are
 * never changed here. Changing the role to or from doctor adds or removes the doctor profile. If the doctor has
 * visits or bills on record, the role stays as it was and the change is refused.
 *
 * Access: an owner and an administrator always keep every permission, so their access is not changed here.
 * For everyone else the access is a custom role or a permission list (see resolveAccess).
 */
export async function updateStaffMember(workspaceId: number, viewer: Viewer, membershipId: string, input: StaffDetailsInput): Promise<StaffChangeResult> {
  const found = await targetFor(workspaceId, viewer, membershipId);
  if (found.error) return found.error;
  const { target } = found;

  const roleLocked = target.role === "OWNER";
  const fieldErrors = validateStaffDetails(input, roleLocked);
  if (Object.keys(fieldErrors).length > 0) return { ok: false, status: 400, error: "Some details need fixing.", fieldErrors };

  const phone = toE164(input.phoneCountry, input.phone);
  if (!phone) return { ok: false, status: 400, error: "Some details need fixing.", fieldErrors: { phone: "Enter a valid phone number." } };

  const role = (roleLocked ? "OWNER" : input.role) as StaffRole;
  const roleChanged = role !== target.role;
  // Making or unmaking an administrator is the owner's call only.
  if (roleChanged && (role === "ADMIN" || target.role === "ADMIN") && viewer.role !== "OWNER") {
    return { ok: false, status: 403, error: "Only the clinic owner can make someone an administrator or change an administrator's role." };
  }

  // Owners and administrators keep every permission. Everyone else gets the access chosen.
  const keepsAllPermissions = roleLocked || (target.role === "ADMIN" && role === "ADMIN");
  let permissions: Permission[] = [...ALL_PERMISSIONS];
  let customRoleId: string | null = null;
  if (!keepsAllPermissions) {
    const access = await resolveAccess(workspaceId, viewer, role, { customRoleId: input.customRoleId, permissions: input.permissions });
    if (!access.ok) return { ok: false, status: access.status, error: access.error, fieldErrors: access.fieldErrors };
    permissions = access.permissions;
    customRoleId = access.customRoleId;
  }

  const fullName = input.fullName.trim().replace(/\s+/g, " ");
  const speciality = input.speciality.trim();

  try {
    await db.$transaction(async (tx) => {
      await tx.profile.update({ where: { id: target.profile.id }, data: { fullName, phone } });
      await tx.membership.update({
        where: { id: target.id },
        data: {
          role,
          department: input.department.trim() || null,
          permissions,
          customRoleId,
        },
      });

      if (role === "DOCTOR") {
        if (target.doctor) {
          await tx.doctorProfile.update({ where: { id: target.doctor.id }, data: { speciality } });
        } else {
          await tx.doctorProfile.create({ data: { workspaceId, membershipId: target.id, speciality } });
        }
      } else if (target.doctor) {
        await tx.doctorProfile.delete({ where: { id: target.doctor.id } });
      }
    });
    return { ok: true };
  } catch (err) {
    if (isBlockedByRecords(err)) return { ok: false, status: 409, error: BLOCKED_BY_HISTORY };
    throw err;
  }
}

/**
 * Removes a person from the clinic's team: their access to this clinic, their doctor profile and their
 * branch links go with it. Their sign-in login is left alone. Refused for the owner, and when the person has
 * visits, bills or notes on record (deactivate them instead, so the history stays readable).
 */
export async function removeStaffMember(workspaceId: number, viewer: Viewer, membershipId: string): Promise<StaffChangeResult> {
  const found = await targetFor(workspaceId, viewer, membershipId);
  if (found.error) return found.error;
  const { target } = found;

  if (target.role === "OWNER") return { ok: false, status: 403, error: "The clinic owner cannot be removed from the team." };

  try {
    await db.membership.delete({ where: { id: target.id } });
    return { ok: true };
  } catch (err) {
    if (isBlockedByRecords(err)) return { ok: false, status: 409, error: BLOCKED_BY_HISTORY };
    throw err;
  }
}

/** Turns a team member on or off, under the same rules as editing them. `updated` is null if the person is not in this clinic. */
export async function changeMemberStatus(
  workspaceId: number,
  viewer: Viewer,
  membershipId: string,
  status: "ACTIVE" | "INACTIVE",
): Promise<{ ok: true; updated: { id: string; status: StaffStatus } | null } | { ok: false; status: 403 | 404; error: string }> {
  const found = await targetFor(workspaceId, viewer, membershipId);
  if (found.error) return found.error;
  return { ok: true, updated: await setMemberStatus(workspaceId, found.target.id, status) };
}
