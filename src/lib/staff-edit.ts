import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { toE164 } from "@/lib/phone";
import { validateStaffDetails, type StaffDetailsInput } from "@/lib/staff-form";
import type { StaffRole } from "@/lib/staff-types";

export type StaffChangeResult =
  | { ok: true }
  | { ok: false; status: 400 | 403 | 404 | 409; error: string; fieldErrors?: Record<string, string> };

type Viewer = { id: string; role: string };

const BLOCKED_BY_HISTORY = "This person has visits, bills or notes on record, so they cannot be changed this way. Deactivate them instead.";

/** A Prisma error that means a row still points at this one (a foreign key that blocks the change). */
function isBlockedByRecords(err: unknown) {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003";
}

/**
 * Checks the viewer may change this team member. Owners and administrators only; nobody changes their own
 * record here (that is on the profile page); only an owner can change an owner.
 */
type Target = NonNullable<Awaited<ReturnType<typeof findTarget>>>;

function findTarget(workspaceId: number, membershipId: string) {
  return db.membership.findFirst({
    where: { id: membershipId, workspaceId },
    include: { doctor: { select: { id: true } }, profile: { select: { id: true, fullName: true } } },
  });
}

async function targetFor(workspaceId: number, viewer: Viewer, membershipId: string): Promise<{ target: Target; error?: undefined } | { target?: undefined; error: StaffChangeResult }> {
  const target = await findTarget(workspaceId, membershipId);
  if (!target) return { error: { ok: false, status: 404, error: "That team member could not be found." } };
  if (target.id === viewer.id) return { error: { ok: false, status: 403, error: "Change your own details on your profile." } };
  if (target.role === "OWNER" && viewer.role !== "OWNER") {
    return { error: { ok: false, status: 403, error: "Only the clinic owner can change the owner." } };
  }
  return { target };
}

/**
 * Changes a team member's name, phone, role, department and speciality. The email and password are never
 * changed here. Changing the role to or from doctor adds or removes the doctor profile. If the doctor has
 * visits or bills on record, the role stays as it was and the change is refused.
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
  const fullName = input.fullName.trim().replace(/\s+/g, " ");
  const speciality = input.speciality.trim();

  try {
    await db.$transaction(async (tx) => {
      await tx.profile.update({ where: { id: target.profile.id }, data: { fullName, phone } });
      await tx.membership.update({
        where: { id: target.id },
        data: { role, department: input.department.trim() || null },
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
