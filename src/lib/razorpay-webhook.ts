import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { decryptDocument } from "@/lib/storage";

/**
 * Razorpay calls the clinic's webhook address when a payment is captured. That confirms the visit even when the
 * patient closed the page before the payment was reported back. Each call is signed with the clinic's webhook
 * secret, so only Razorpay can get a visit marked as paid.
 */

export type WebhookResult = { status: 200 | 400 | 404; body: Record<string, unknown> };

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function handleRazorpayWebhook(token: string, rawBody: string, signature: string | null): Promise<WebhookResult> {
  if (!token) return { status: 404, body: { error: "Unknown webhook." } };
  const account = await db.razorpayAccount.findUnique({
    where: { webhookToken: token },
    select: { workspaceId: true, webhookSecret: true },
  });
  if (!account?.webhookSecret) return { status: 404, body: { error: "Unknown webhook." } };

  const secret = decryptDocument(account.webhookSecret).toString("utf8");
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  if (!signature || !safeEqual(expected, signature)) return { status: 400, body: { error: "Signature does not match." } };

  let event: { event?: unknown; payload?: { payment?: { entity?: unknown } } };
  try {
    event = JSON.parse(rawBody) as typeof event;
  } catch {
    return { status: 400, body: { error: "Send the event as JSON." } };
  }
  // Other events (failed payments, refunds) do not change a visit, so they are acknowledged and ignored.
  if (event.event !== "payment.captured") return { status: 200, body: { ok: true, ignored: true } };

  const payment = event.payload?.payment?.entity as { id?: unknown; order_id?: unknown; amount?: unknown } | undefined;
  if (!payment || typeof payment.id !== "string" || typeof payment.order_id !== "string" || typeof payment.amount !== "number") {
    return { status: 200, body: { ok: true, ignored: true } };
  }

  const visit = await db.appointment.findFirst({
    where: { workspaceId: account.workspaceId, razorpayOrderId: payment.order_id },
    select: { id: true, paymentStatus: true, paymentAmount: true },
  });
  if (!visit || visit.paymentStatus === "PAID" || visit.paymentStatus === "NOT_REQUIRED") {
    return { status: 200, body: { ok: true, ignored: true } };
  }

  // The amount must be the visit's price. Anything else is not marked paid, and is logged for the clinic to look at.
  const expectedPaise = Math.round(Number(visit.paymentAmount) * 100);
  if (payment.amount !== expectedPaise) {
    console.error(`Razorpay payment ${payment.id} for order ${payment.order_id} is ${payment.amount} paise; the visit expects ${expectedPaise}.`);
    return { status: 200, body: { ok: true, ignored: true } };
  }

  await db.appointment.updateMany({
    where: { id: visit.id, paymentStatus: { in: ["AWAITING_PAYMENT", "PROOF_SUBMITTED"] } },
    data: { paymentStatus: "PAID", paymentMethod: "RAZORPAY", razorpayPaymentId: payment.id, paymentReceivedAt: new Date() },
  });
  return { status: 200, body: { ok: true } };
}
