import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { emailError } from "@/lib/auth/validation";
import { phoneError, toE164 } from "@/lib/phone";

const NO_STORE = { "Cache-Control": "no-store" };
const NAME_MAX = 100;
const ORGANISATION_MAX = 120;

/**
 * POST /api/demo-requests: a visitor asks for a demo from the landing page. Public, so it takes no
 * sign-in. It stores the request for the sales team; nothing is sent to the visitor from here.
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the request as JSON." }, { status: 400, headers: NO_STORE });

  const text = (key: string) => (typeof body[key] === "string" ? (body[key] as string).trim() : "");
  const fieldErrors: Record<string, string> = {};

  const name = text("name");
  if (!name) fieldErrors.name = "Enter your name.";
  else if (name.length > NAME_MAX) fieldErrors.name = `Use ${NAME_MAX} characters or fewer.`;

  const organisation = text("organisation");
  if (organisation.length > ORGANISATION_MAX) fieldErrors.organisation = `Use ${ORGANISATION_MAX} characters or fewer.`;

  const email = text("workEmail");
  const emailProblem = emailError(email);
  if (emailProblem) fieldErrors.workEmail = emailProblem;

  // The phone is required on the hero form, which asks for a callback. The demo dialog does not send one.
  const phoneCountry = text("phoneCountry") || "IN";
  const rawPhone = text("phone");
  let phone: string | null = null;
  if (rawPhone || body.source === "hero") {
    const problem = phoneError(phoneCountry, rawPhone);
    if (problem) fieldErrors.phone = problem;
    else phone = toE164(phoneCountry, rawPhone);
  }

  const source = body.source === "hero" ? "HERO" : body.source === "demo-modal" ? "DEMO_MODAL" : null;
  if (!source) fieldErrors.source = "Unknown form.";

  if (Object.keys(fieldErrors).length > 0 || !source) {
    return NextResponse.json({ error: "Please check the highlighted details.", fieldErrors }, { status: 400, headers: NO_STORE });
  }

  await db.demoRequest.create({
    data: { source, name, organisation: organisation || null, workEmail: email.toLowerCase(), phone },
  });
  return NextResponse.json({ ok: true }, { status: 201, headers: NO_STORE });
}
