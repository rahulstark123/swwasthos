import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { decryptDocument, encryptDocument } from "@/lib/storage";

/**
 * A clinic connects its own Razorpay account with its API Key ID and Key Secret (from the Razorpay dashboard).
 * Patient payments taken through that account settle to the bank account set in the clinic's Razorpay settings.
 * Before the keys are saved, Razorpay is asked to confirm them, so a typo is caught on the spot.
 */

const API = "https://api.razorpay.com/v1";
const KEY_ID = /^rzp_(test|live)_[A-Za-z0-9]{8,64}$/;

export type RazorpayStatus = {
  connected: boolean;
  /** The Key ID with its middle hidden, e.g. rzp_test_…4f2a. Never the secret. */
  keyIdMasked: string | null;
  mode: "test" | "live" | null;
  connectedAt: string | null;
};

export async function razorpayStatus(workspaceId: number): Promise<RazorpayStatus> {
  const row = await db.razorpayAccount.findUnique({
    where: { workspaceId },
    select: { keyId: true, mode: true, connectedAt: true },
  });
  if (!row) return { connected: false, keyIdMasked: null, mode: null, connectedAt: null };
  return {
    connected: true,
    keyIdMasked: `${row.keyId.slice(0, 9)}…${row.keyId.slice(-4)}`,
    mode: row.mode === "live" ? "live" : "test",
    connectedAt: row.connectedAt.toISOString(),
  };
}

/** Checks the keys with Razorpay, then saves them for the clinic. The secret is encrypted before it is stored. */
export async function connectRazorpay(
  workspaceId: number,
  profileId: string,
  input: { keyId: string; keySecret: string },
): Promise<{ ok: true } | { ok: false; status: 400 | 502; error: string }> {
  const keyId = input.keyId.trim();
  const keySecret = input.keySecret.trim();
  if (!KEY_ID.test(keyId)) return { ok: false, status: 400, error: "The Key ID should start with rzp_test_ or rzp_live_. Copy it from the Razorpay dashboard." };
  if (keySecret.length < 8 || keySecret.length > 200) return { ok: false, status: 400, error: "Enter the Key Secret from the Razorpay dashboard." };

  // A cheap authenticated call: Razorpay answers 401 for keys it does not know.
  let res: Response;
  try {
    res = await fetch(`${API}/payments?count=1`, {
      headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`, "utf8").toString("base64")}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return { ok: false, status: 502, error: "Razorpay could not be reached. Check the connection and try again." };
  }
  if (res.status === 401) return { ok: false, status: 400, error: "Razorpay did not accept these keys. Check the Key ID and Key Secret." };
  if (!res.ok) return { ok: false, status: 502, error: "Razorpay could not confirm the keys. Try again in a minute." };

  const mode = keyId.startsWith("rzp_live_") ? "live" : "test";
  const sealed = new Uint8Array(encryptDocument(Buffer.from(keySecret, "utf8")));
  await db.razorpayAccount.upsert({
    where: { workspaceId },
    create: { workspaceId, keyId, keySecret: sealed, mode, connectedBy: profileId },
    update: { keyId, keySecret: sealed, mode, connectedBy: profileId, connectedAt: new Date() },
  });
  return { ok: true };
}

export async function disconnectRazorpay(workspaceId: number): Promise<void> {
  await db.razorpayAccount.deleteMany({ where: { workspaceId } });
}

export type WebhookDetails = { path: string; secret: string };

/** Creates a new webhook address and secret for the clinic's Razorpay account. The old pair stops working. */
export async function resetRazorpayWebhook(workspaceId: number): Promise<WebhookDetails | null> {
  const token = randomBytes(16).toString("hex");
  const secret = randomBytes(24).toString("hex");
  const sealed = new Uint8Array(encryptDocument(Buffer.from(secret, "utf8")));
  const updated = await db.razorpayAccount.updateMany({ where: { workspaceId }, data: { webhookToken: token, webhookSecret: sealed } });
  if (updated.count === 0) return null;
  return { path: `/api/webhooks/razorpay/${token}`, secret };
}

/**
 * The webhook address and secret to paste into Razorpay. Made the first time they are asked for.
 * Null when Razorpay is not connected.
 */
export async function razorpayWebhookDetails(workspaceId: number): Promise<WebhookDetails | null> {
  const row = await db.razorpayAccount.findUnique({ where: { workspaceId }, select: { webhookToken: true, webhookSecret: true } });
  if (!row) return null;
  if (!row.webhookToken || !row.webhookSecret) return resetRazorpayWebhook(workspaceId);
  return { path: `/api/webhooks/razorpay/${row.webhookToken}`, secret: decryptDocument(row.webhookSecret).toString("utf8") };
}
