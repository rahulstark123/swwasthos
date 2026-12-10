import { NextResponse, type NextRequest } from "next/server";
import { NO_MATCH_MESSAGE, matchPatientForSlug } from "@/lib/patient-match";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * POST /api/book/[slug]/lookup: a returning patient gives their portal code, and gets their name, email and phone
 * back to fill in the booking form. Public, so the code must match one record before anything is returned. An
 * unknown code and a bad request get the same answer, so the lookup cannot be used to find which codes exist.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: NO_MATCH_MESSAGE }, { status: 400, headers: NO_STORE });

  const match = await matchPatientForSlug(slug, typeof body.portalCode === "string" ? body.portalCode : "");
  if (!match) return NextResponse.json({ error: NO_MATCH_MESSAGE }, { status: 404, headers: NO_STORE });

  return NextResponse.json({ fullName: match.fullName, email: match.email, phone: match.phone }, { headers: NO_STORE });
}
