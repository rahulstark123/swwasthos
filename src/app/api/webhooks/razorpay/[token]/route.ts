import { NextResponse, type NextRequest } from "next/server";
import { handleRazorpayWebhook } from "@/lib/razorpay-webhook";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * POST /api/webhooks/razorpay/[token]: Razorpay reports a captured payment. Public, because Razorpay calls it;
 * the token picks the clinic and the signature proves the call came from Razorpay.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const rawBody = await request.text();
  const result = await handleRazorpayWebhook(token, rawBody, request.headers.get("x-razorpay-signature"));
  return NextResponse.json(result.body, { status: result.status, headers: NO_STORE });
}
