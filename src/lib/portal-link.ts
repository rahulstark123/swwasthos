import "server-only";
import { createHash, randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { ensureProfile } from "@/lib/auth/workspace";

/**
 * Linking a patient's login to their clinic record. The clinic issues a one-time code; the patient
 * enters it in the portal. Only a hash of the code is stored, so a leaked database cannot be used to
 * link accounts. A code works once and expires after CODE_DAYS.
 */

export const CODE_DAYS = 7;

// No 0, O, 1 or I, so a code read aloud or copied by hand is easy to get right.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function normalise(code: string) {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function hashCode(code: string) {
  return createHash("sha256").update(normalise(code)).digest("hex");
}

/** A new code, formatted as XXXX-XXXX. */
function newCode(): string {
  let raw = "";
  for (let i = 0; i < 8; i++) raw += ALPHABET[randomInt(ALPHABET.length)];
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

/**
 * Issues a code for one patient of this clinic. Any earlier unused code for that patient stops working,
 * so there is only ever one live code. Returns "not-found" if the patient is not in this clinic.
 */
export async function issuePortalCode(workspaceId: number, patientId: string, createdById: string): Promise<{ code: string; expiresAt: Date } | "not-found"> {
  const patient = await db.patient.findFirst({ where: { id: patientId, workspaceId }, select: { id: true } });
  if (!patient) return "not-found";

  const now = new Date();
  const code = newCode();
  const expiresAt = new Date(now.getTime() + CODE_DAYS * 24 * 60 * 60 * 1000);
  await db.$transaction([
    db.patientInvite.updateMany({ where: { patientId, usedAt: null, expiresAt: { gt: now } }, data: { expiresAt: now } }),
    db.patientInvite.create({ data: { workspaceId, patientId, codeHash: hashCode(code), createdById, expiresAt } }),
  ]);
  return { code, expiresAt };
}

export type RedeemResult = { ok: true } | { ok: false; error: string };

/** Links the signed-in patient's login to the record the code belongs to. */
export async function redeemPortalCode(profileId: string, email: string, fullName: string, code: string): Promise<RedeemResult> {
  const invalid = { ok: false as const, error: "That code is not valid. Check it, or ask your clinic for a new one." };
  if (normalise(code).length !== 8) return invalid;

  const invite = await db.patientInvite.findUnique({
    where: { codeHash: hashCode(code) },
    select: { id: true, workspaceId: true, patientId: true, expiresAt: true, usedAt: true },
  });
  if (!invite || invite.usedAt || invite.expiresAt.getTime() < Date.now()) return invalid;

  if (await db.patientAccount.findUnique({ where: { profileId }, select: { patientId: true } })) {
    return { ok: false, error: "Your login is already linked to a clinic record." };
  }
  if (await db.patientAccount.findUnique({ where: { patientId: invite.patientId }, select: { profileId: true } })) {
    return { ok: false, error: "This record is already linked to another login. Ask your clinic for help." };
  }

  await ensureProfile(profileId, email, fullName);
  try {
    await db.$transaction(async (tx) => {
      // Claim the code first, so two people cannot use the same code at once.
      const claimed = await tx.patientInvite.updateMany({ where: { id: invite.id, usedAt: null }, data: { usedAt: new Date() } });
      if (claimed.count !== 1) throw new Error("code-used");
      await tx.patientAccount.create({ data: { workspaceId: invite.workspaceId, patientId: invite.patientId, profileId } });
    });
  } catch {
    return invalid;
  }
  return { ok: true };
}
