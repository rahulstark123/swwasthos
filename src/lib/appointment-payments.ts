import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { decryptDocument } from "@/lib/storage";
import { compressPaymentProof } from "@/lib/compress";

/**
 * Online payment for a visit booked on the public page.
 *
 * - Razorpay: the patient pays in Razorpay's window. The server checks the signature and asks Razorpay about the
 *   payment before the visit is marked paid. The visit is confirmed at once.
 * - UPI: the patient pays the clinic's UPI ID (or scans its QR code), then uploads a screenshot. The visit waits
 *   until the clinic checks the screenshot and marks the payment received.
 *
 * A visit waiting for payment holds its time for HOLD_MINUTES. After that the time is free for someone else.
 * The patient reaches the payment steps with a token that was returned once, when the visit was booked. Only its
 * hash is stored.
 */

export const HOLD_MINUTES = 30;
const RAZORPAY_API = "https://api.razorpay.com/v1";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PROOF_PATTERN = /^data:image\/(png|jpeg);base64,/;
/** The largest screenshot accepted before compression (about 6 MB of image). */
const PROOF_RAW_MAX = 8_000_000;
const REFERENCE = /^[A-Za-z0-9-]{0,40}$/;

export type Fail = {
  ok: false;
  status: 400 | 401 | 403 | 404 | 409 | 502;
  error: string;
  fieldErrors?: Record<string, string>;
};

export function newPaymentToken(): string {
  return randomBytes(24).toString("base64url");
}

export function hashPaymentToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Visits still waiting for payment that were booked before this moment no longer hold their time. */
export function paymentHoldCutoff(now: number = Date.now()): Date {
  return new Date(now - HOLD_MINUTES * 60_000);
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Finds the visit for a patient's token, within one clinic's booking page. Null when the token does not match. */
async function findPatientVisit(slug: string, id: string, token: string) {
  if (!UUID.test(id) || token.length < 20 || token.length > 100) return null;
  const workspace = await db.workspace.findUnique({ where: { bookingSlug: slug }, select: { id: true, name: true, currency: true } });
  if (!workspace) return null;
  const visit = await db.appointment.findFirst({
    where: { id, workspaceId: workspace.id, paymentTokenHash: hashPaymentToken(token) },
    select: {
      id: true,
      status: true,
      paymentStatus: true,
      paymentAmount: true,
      paymentCurrency: true,
      razorpayOrderId: true,
      razorpayPaymentId: true,
      guestName: true,
      guestEmail: true,
      bookingType: { select: { name: true, acceptsRazorpay: true, acceptsUpi: true } },
    },
  });
  return visit ? { workspace, visit } : null;
}

async function razorpayKeys(workspaceId: number): Promise<{ keyId: string; keySecret: string } | null> {
  const row = await db.razorpayAccount.findUnique({ where: { workspaceId }, select: { keyId: true, keySecret: true } });
  if (!row) return null;
  return { keyId: row.keyId, keySecret: decryptDocument(row.keySecret).toString("utf8") };
}

async function razorpayCall<T>(
  keys: { keyId: string; keySecret: string },
  method: "GET" | "POST",
  path: string,
  body?: unknown,
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  let res: Response;
  try {
    res = await fetch(`${RAZORPAY_API}${path}`, {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${keys.keyId}:${keys.keySecret}`, "utf8").toString("base64")}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return { ok: false, error: "Razorpay could not be reached. Check the connection and try again." };
  }
  const data = (await res.json().catch(() => null)) as T | null;
  if (!res.ok || !data) return { ok: false, error: "Razorpay could not take this payment. Try again in a minute." };
  return { ok: true, data };
}

export type RazorpayStart = {
  keyId: string;
  orderId: string;
  /** In the smallest unit (paise for INR). */
  amount: number;
  currency: string;
  clinicName: string;
  description: string;
  prefill: { name: string; email: string };
};

/** Opens a Razorpay order for the visit, on the clinic's own Razorpay account. */
export async function startRazorpayPayment(slug: string, id: string, token: string): Promise<{ ok: true; value: RazorpayStart } | Fail> {
  const found = await findPatientVisit(slug, id, token);
  if (!found) return { ok: false, status: 404, error: "This booking could not be found." };
  const { workspace, visit } = found;
  if (visit.paymentStatus === "PAID") return { ok: false, status: 409, error: "This visit is already paid." };
  if (visit.paymentStatus !== "AWAITING_PAYMENT") return { ok: false, status: 409, error: "This visit is not waiting for payment." };
  if (!visit.bookingType?.acceptsRazorpay) return { ok: false, status: 400, error: "Card payment is not offered for this visit." };

  const keys = await razorpayKeys(workspace.id);
  if (!keys) return { ok: false, status: 400, error: "Card payment is not available for this clinic right now. Pay by UPI or at the clinic." };

  const amount = Math.round(Number(visit.paymentAmount) * 100);
  if (!Number.isInteger(amount) || amount <= 0) return { ok: false, status: 400, error: "This visit has no amount to pay." };
  const currency = visit.paymentCurrency ?? workspace.currency;

  const order = await razorpayCall<{ id: string }>(keys, "POST", "/orders", {
    amount,
    currency,
    receipt: visit.id,
    notes: { appointmentId: visit.id },
  });
  if (!order.ok) return { ok: false, status: 502, error: order.error };

  await db.appointment.update({
    where: { id: visit.id },
    data: { razorpayOrderId: order.data.id, paymentMethod: "RAZORPAY" },
  });

  return {
    ok: true,
    value: {
      keyId: keys.keyId,
      orderId: order.data.id,
      amount,
      currency,
      clinicName: workspace.name,
      description: visit.bookingType.name,
      prefill: { name: visit.guestName ?? "", email: visit.guestEmail ?? "" },
    },
  };
}

/**
 * Confirms a Razorpay payment the patient just made. The signature proves the payment came from Razorpay for this
 * order. Razorpay is asked once more that the payment was captured for the right amount.
 */
export async function confirmRazorpayPayment(
  slug: string,
  id: string,
  token: string,
  input: { orderId: string; paymentId: string; signature: string },
): Promise<{ ok: true; status: string } | Fail> {
  const found = await findPatientVisit(slug, id, token);
  if (!found) return { ok: false, status: 404, error: "This booking could not be found." };
  const { workspace, visit } = found;

  if (visit.paymentStatus === "PAID" && visit.razorpayPaymentId === input.paymentId) return { ok: true, status: visit.status };
  if (visit.paymentStatus !== "AWAITING_PAYMENT" || visit.razorpayOrderId !== input.orderId) {
    return { ok: false, status: 409, error: "This payment does not match the booking. Start the payment again." };
  }

  const keys = await razorpayKeys(workspace.id);
  if (!keys) return { ok: false, status: 400, error: "Card payment is not available for this clinic right now." };

  const expected = createHmac("sha256", keys.keySecret).update(`${input.orderId}|${input.paymentId}`).digest("hex");
  if (!safeEqual(expected, input.signature)) {
    return { ok: false, status: 400, error: "The payment could not be verified. If money was taken, contact the clinic." };
  }

  const payment = await razorpayCall<{ status: string; order_id: string; amount: number }>(keys, "GET", `/payments/${input.paymentId}`);
  if (!payment.ok) return { ok: false, status: 502, error: payment.error };
  const amount = Math.round(Number(visit.paymentAmount) * 100);
  if (payment.data.order_id !== input.orderId || payment.data.amount !== amount || payment.data.status !== "captured") {
    return { ok: false, status: 409, error: "Razorpay has not confirmed this payment yet. If money was taken, contact the clinic." };
  }

  await db.appointment.updateMany({
    where: { id: visit.id, paymentStatus: "AWAITING_PAYMENT" },
    data: { paymentStatus: "PAID", paymentMethod: "RAZORPAY", razorpayPaymentId: input.paymentId, paymentReceivedAt: new Date() },
  });
  return { ok: true, status: visit.status };
}

/**
 * Saves the screenshot of a UPI payment the patient made, and the reference number if they typed one.
 * The visit then waits for the clinic to check it.
 */
export async function submitUpiProof(
  slug: string,
  id: string,
  token: string,
  input: { proof: unknown; reference: unknown },
): Promise<{ ok: true } | Fail> {
  const found = await findPatientVisit(slug, id, token);
  if (!found) return { ok: false, status: 404, error: "This booking could not be found." };
  const { workspace, visit } = found;
  if (visit.paymentStatus === "PAID") return { ok: false, status: 409, error: "This visit is already paid." };
  if (visit.paymentStatus !== "AWAITING_PAYMENT" && visit.paymentStatus !== "PROOF_SUBMITTED") {
    return { ok: false, status: 409, error: "This visit is not waiting for payment." };
  }
  if (!visit.bookingType?.acceptsUpi) return { ok: false, status: 400, error: "UPI is not offered for this visit." };

  if (typeof input.proof !== "string" || !PROOF_PATTERN.test(input.proof)) {
    return { ok: false, status: 400, error: "Upload a PNG or JPEG screenshot.", fieldErrors: { proof: "Upload a PNG or JPEG screenshot." } };
  }
  if (input.proof.length > PROOF_RAW_MAX) {
    return { ok: false, status: 400, error: "That screenshot is too large. Use one under 5 MB.", fieldErrors: { proof: "Use an image under 5 MB." } };
  }
  const reference = typeof input.reference === "string" ? input.reference.trim() : "";
  if (!REFERENCE.test(reference)) {
    return { ok: false, status: 400, error: "Check the reference number.", fieldErrors: { reference: "Use letters and numbers only, up to 40 characters." } };
  }

  let stored: string;
  try {
    stored = await compressPaymentProof(input.proof);
  } catch {
    return { ok: false, status: 400, error: "That file is not a readable image.", fieldErrors: { proof: "That file is not a readable image." } };
  }

  await db.appointment.updateMany({
    where: { id: visit.id, workspaceId: workspace.id, paymentStatus: { in: ["AWAITING_PAYMENT", "PROOF_SUBMITTED"] } },
    data: {
      paymentStatus: "PROOF_SUBMITTED",
      paymentMethod: "UPI",
      paymentProof: stored,
      paymentReference: reference || null,
      paymentProofAt: new Date(),
    },
  });
  return { ok: true };
}

/** Clinic side: the visit's payment, if it belongs to the clinic. */
export async function clinicVisit(workspaceId: number, id: string) {
  if (!UUID.test(id)) return null;
  return db.appointment.findFirst({
    where: { id, workspaceId },
    select: {
      id: true,
      doctorId: true,
      paymentStatus: true,
      paymentMethod: true,
      paymentAmount: true,
      paymentCurrency: true,
      paymentReference: true,
      razorpayPaymentId: true,
      paymentProof: true,
      paymentProofAt: true,
      paymentReceivedAt: true,
    },
  });
}

/**
 * The clinic confirms a UPI payment ("received") or sends it back ("not-received", so the patient can upload again).
 * A Razorpay payment is already confirmed, so it is left alone.
 */
export async function setPaymentVerdict(
  workspaceId: number,
  visitId: string,
  profileId: string,
  action: "received" | "not-received",
): Promise<{ ok: true } | Fail> {
  const visit = await clinicVisit(workspaceId, visitId);
  if (!visit) return { ok: false, status: 404, error: "This visit could not be found." };
  if (visit.paymentStatus === "NOT_REQUIRED") return { ok: false, status: 400, error: "This visit does not take online payment." };

  if (action === "received") {
    if (visit.paymentStatus === "PAID") return { ok: true };
    await db.appointment.updateMany({
      where: { id: visit.id, workspaceId, paymentStatus: { in: ["AWAITING_PAYMENT", "PROOF_SUBMITTED"] } },
      data: { paymentStatus: "PAID", paymentReceivedAt: new Date(), paymentReceivedById: profileId },
    });
    return { ok: true };
  }

  if (visit.paymentStatus !== "PROOF_SUBMITTED") return { ok: false, status: 409, error: "There is no payment screenshot to send back." };
  await db.appointment.updateMany({
    where: { id: visit.id, workspaceId, paymentStatus: "PROOF_SUBMITTED" },
    data: { paymentStatus: "AWAITING_PAYMENT", paymentMethod: null, paymentProof: null, paymentReference: null, paymentProofAt: null },
  });
  return { ok: true };
}
