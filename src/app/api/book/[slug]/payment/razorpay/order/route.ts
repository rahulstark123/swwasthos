import { NextResponse, type NextRequest } from "next/server";
import { startRazorpayPayment } from "@/lib/appointment-payments";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * POST /api/book/[slug]/payment/razorpay/order: opens a Razorpay order for a visit the patient just booked.
 * Public, so the patient's payment token is the only key. Body: { id, token }.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = (await request.json().catch(() => null)) as { id?: unknown; token?: unknown } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  const token = typeof body?.token === "string" ? body.token : "";
  const result = await startRazorpayPayment(slug, id, token);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json(result.value, { headers: NO_STORE });
}
