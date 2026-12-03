import "server-only";
import { db } from "@/lib/db";
import { compressQr } from "@/lib/compress";
import { UPI_ID } from "@/lib/services-shared";

/**
 * The clinic's UPI details: a UPI ID and/or a QR code. They are saved once in Settings, Integrations, and new
 * booking types start with them. A QR image is compressed on the server before it is stored.
 */

const QR_PATTERN = /^data:image\/(png|jpeg);base64,/;
/** The largest QR data URL accepted before compression (about 2 MB of image). */
const QR_RAW_MAX = 2_800_000;

export type SavedUpi = { upiId: string | null; upiQr: string | null };

/** Checks a UPI ID typed in the browser. Empty means none. */
export function checkUpiId(raw: unknown): { ok: true; value: string | null } | { ok: false; error: string } {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return { ok: true, value: null };
  if (!UPI_ID.test(value)) return { ok: false, error: "Enter a UPI ID like yourname@okbank. It has no spaces and one @." };
  return { ok: true, value };
}

/**
 * Checks a QR image sent from the browser. Returns the compressed image; null to remove it; or undefined when nothing
 * was sent, so the saved one is kept.
 */
export async function prepareUpiQr(raw: unknown): Promise<{ ok: true; value: string | null | undefined } | { ok: false; error: string }> {
  if (raw === undefined) return { ok: true, value: undefined };
  if (raw === null || raw === "") return { ok: true, value: null };
  if (typeof raw !== "string" || !QR_PATTERN.test(raw)) return { ok: false, error: "The QR code must be a PNG or JPEG image." };
  if (raw.length > QR_RAW_MAX) return { ok: false, error: "That QR image is too large. Use one under 2 MB." };
  try {
    return { ok: true, value: await compressQr(raw) };
  } catch {
    return { ok: false, error: "That file is not a readable image." };
  }
}

export async function savedUpi(workspaceId: number): Promise<SavedUpi> {
  const row = await db.paymentSettings.findUnique({ where: { workspaceId }, select: { upiId: true, upiQr: true } });
  return { upiId: row?.upiId ?? null, upiQr: row?.upiQr ?? null };
}

/** Saves the clinic's UPI details. An undefined QR keeps the one already saved. */
export async function saveUpi(workspaceId: number, input: { upiId: string | null; upiQr: string | null | undefined }): Promise<void> {
  await db.paymentSettings.upsert({
    where: { workspaceId },
    create: { workspaceId, upiId: input.upiId, upiQr: input.upiQr ?? null },
    update: input.upiQr === undefined ? { upiId: input.upiId } : { upiId: input.upiId, upiQr: input.upiQr },
  });
}
