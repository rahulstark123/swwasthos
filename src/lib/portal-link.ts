import "server-only";
import { createHash } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { ensureProfile } from "@/lib/auth/workspace";
import { digitsOnly } from "@/lib/patient-code";

/**
 * Linking a patient's login to a clinic record with the record's permanent 8-digit code. One login can be linked
 * to several records (one per clinic or doctor). Each record can be linked to only one login.
 *
 * Codes from the older one-time invites (letters and digits) still work until they are used or expire. Only
 * a hash of an invite code is stored.
 */

const INVALID = "That code is not valid. Check it, or ask your clinic for help.";
const ALREADY_YOURS = "This record is already linked to your login.";
const LINKED_ELSEWHERE = "This record is already linked to another login. Ask your clinic for help.";

function normalise(code: string) {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function hashCode(code: string) {
  return createHash("sha256").update(normalise(code)).digest("hex");
}

export type RedeemResult = { ok: true; patientId: string } | { ok: false; error: string };

/** Links the signed-in patient's login to the record the code belongs to. */
export async function redeemPortalCode(profileId: string, email: string | null, fullName: string, code: string): Promise<RedeemResult> {
  const digits = digitsOnly(code);
  if (digits.length === 8) return redeemPatientCode(profileId, email, fullName, digits);
  return redeemInvite(profileId, email, fullName, code);
}

/** Checks whether a record is free to link to this login. Returns an error message, or null when it is free. */
async function linkProblem(profileId: string, patientId: string): Promise<string | null> {
  const existing = await db.patientAccount.findUnique({ where: { patientId }, select: { profileId: true } });
  if (!existing) return null;
  return existing.profileId === profileId ? ALREADY_YOURS : LINKED_ELSEWHERE;
}

/** The permanent code on the patient's record. */
async function redeemPatientCode(profileId: string, email: string | null, fullName: string, digits: string): Promise<RedeemResult> {
  const patient = await db.patient.findUnique({ where: { portalCode: digits }, select: { id: true, workspaceId: true } });
  if (!patient) return { ok: false, error: INVALID };

  const problem = await linkProblem(profileId, patient.id);
  if (problem) return { ok: false, error: problem };

  await ensureProfile(profileId, email, fullName);
  try {
    await db.patientAccount.create({ data: { workspaceId: patient.workspaceId, patientId: patient.id, profileId } });
  } catch (err) {
    // Two requests at once: the database refuses the second link.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return { ok: false, error: LINKED_ELSEWHERE };
    throw err;
  }
  return { ok: true, patientId: patient.id };
}

/** An older one-time invite code. */
async function redeemInvite(profileId: string, email: string | null, fullName: string, code: string): Promise<RedeemResult> {
  if (normalise(code).length !== 8) return { ok: false, error: INVALID };

  const invite = await db.patientInvite.findUnique({
    where: { codeHash: hashCode(code) },
    select: { id: true, workspaceId: true, patientId: true, expiresAt: true, usedAt: true },
  });
  if (!invite || invite.usedAt || invite.expiresAt.getTime() < Date.now()) return { ok: false, error: INVALID };

  const problem = await linkProblem(profileId, invite.patientId);
  if (problem) return { ok: false, error: problem };

  await ensureProfile(profileId, email, fullName);
  try {
    await db.$transaction(async (tx) => {
      // Claim the code first, so two people cannot use the same code at once.
      const claimed = await tx.patientInvite.updateMany({ where: { id: invite.id, usedAt: null }, data: { usedAt: new Date() } });
      if (claimed.count !== 1) throw new Error("code-used");
      await tx.patientAccount.create({ data: { workspaceId: invite.workspaceId, patientId: invite.patientId, profileId } });
    });
  } catch {
    return { ok: false, error: INVALID };
  }
  return { ok: true, patientId: invite.patientId };
}
