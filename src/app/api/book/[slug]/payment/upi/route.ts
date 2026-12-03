import { NextResponse, type NextRequest } from "next/server";
import { submitUpiProof } from "@/lib/appointment-payments";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * POST /api/book/[slug]/payment/upi: the patient uploads a screenshot of a UPI payment, with the reference number
 * if they have it. The clinic checks it next. Body: { id, token, proof (data URL), reference? }.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const text = (key: string) => (typeof body?.[key] === "string" ? (body[key] as string) : "");
  const result = await submitUpiProof(slug, text("id"), text("token"), { proof: body?.proof, reference: body?.reference });
  if (!result.ok) {
    return NextResponse.json({ error: result.error, fieldErrors: result.fieldErrors }, { status: result.status, headers: NO_STORE });
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
