import { NextResponse, type NextRequest } from "next/server";
import { confirmRazorpayPayment } from "@/lib/appointment-payments";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * POST /api/book/[slug]/payment/razorpay/verify: called after Razorpay's window reports success. Confirms the
 * signature and the captured payment, then confirms the visit. Body: { id, token, razorpay_order_id, razorpay_payment_id, razorpay_signature }.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const text = (key: string) => (typeof body?.[key] === "string" ? (body[key] as string) : "");
  const result = await confirmRazorpayPayment(slug, text("id"), text("token"), {
    orderId: text("razorpay_order_id"),
    paymentId: text("razorpay_payment_id"),
    signature: text("razorpay_signature"),
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ ok: true, status: result.status }, { headers: NO_STORE });
}
