import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Razorpay, called directly over its REST API (no SDK). The secret stays on the server. The payment
 * signature is checked with HMAC-SHA256 over "order_id|payment_id", which only Razorpay and we can compute.
 */

const API = "https://api.razorpay.com/v1";

function keys() {
  const id = process.env.RAZORPAY_KEY_ID?.trim();
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!id || !secret) throw new Error("Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.");
  return { id, secret };
}

/** The public key id the browser needs to open Razorpay Checkout. Never the secret. */
export function publicKeyId(): string {
  return keys().id;
}

/** Creates an order for an amount in paise. The receipt is our own transaction id. */
export async function createOrder(input: { amountPaise: number; currency: string; receipt: string; notes: Record<string, string> }): Promise<{ id: string }> {
  const { id, secret } = keys();
  const res = await fetch(`${API}/orders`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ amount: input.amountPaise, currency: input.currency, receipt: input.receipt.slice(0, 40), notes: input.notes }),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const body = (await res.json().catch(() => null)) as { id?: unknown; error?: { description?: string } } | null;
  if (!res.ok || typeof body?.id !== "string") {
    throw new Error(`Razorpay could not create the order${body?.error?.description ? `: ${body.error.description}` : "."}`);
  }
  return { id: body.id };
}

/** True only if the signature Razorpay returned matches the order and payment ids, using our secret. */
export function signatureMatches(orderId: string, paymentId: string, signature: string): boolean {
  const { secret } = keys();
  const expected = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
