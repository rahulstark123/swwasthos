import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { getProfileView, updateProfile } from "@/lib/profile-data";
import { validateProfile, type ProfileInput } from "@/lib/profile-form";

const NO_STORE = { "Cache-Control": "no-store" };
const SUPPORT_EMAIL = "support@swwasthos.online";

/** GET /api/profile: the signed-in person's profile, doctor details and signature. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const view = await getProfileView(user.id);
  if (!view) return NextResponse.json({ error: "Your profile could not be found." }, { status: 404, headers: NO_STORE });
  return NextResponse.json(view, { headers: NO_STORE });
}

const text = (v: unknown) => (typeof v === "string" ? v : "");

/**
 * PATCH /api/profile: update name, mobile number, date format and (for doctors) professional details.
 * The sign-in email cannot be changed here; a request that tries to change it is refused.
 */
export async function PATCH(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });

  const current = await getProfileView(user.id);
  if (!current) return NextResponse.json({ error: "Your profile could not be found." }, { status: 404, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the profile as JSON." }, { status: 400, headers: NO_STORE });

  if (typeof body.email === "string" && body.email.trim().toLowerCase() !== current.email.toLowerCase()) {
    return NextResponse.json(
      { error: "Your sign-in email cannot be changed here.", fieldErrors: { email: `To change your sign-in email, write to ${SUPPORT_EMAIL}.` } },
      { status: 400, headers: NO_STORE },
    );
  }

  // Each section sends only its own fields. Anything not sent keeps its saved value.
  const pick = (key: string, saved: string) => (key in body ? text(body[key]) : saved);
  const doctor = current.doctor;
  const input: ProfileInput = {
    fullName: pick("fullName", current.fullName),
    phoneCountry: pick("phoneCountry", current.phoneCountry),
    phone: pick("phone", current.phone),
    dateFormat: pick("dateFormat", current.dateFormat),
    speciality: pick("speciality", doctor?.speciality ?? ""),
    qualifications: pick("qualifications", doctor?.qualifications ?? ""),
    registrationNumber: pick("registrationNumber", doctor?.registrationNumber ?? ""),
    registeringBody: pick("registeringBody", doctor?.registeringBody ?? ""),
    yearsExperience: pick("yearsExperience", doctor?.yearsExperience ?? ""),
  };

  const fieldErrors = validateProfile(input, current.isDoctor);
  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json({ error: "Some details need fixing.", fieldErrors }, { status: 400, headers: NO_STORE });
  }

  await updateProfile(user.id, input);
  const view = await getProfileView(user.id);
  return NextResponse.json(view, { headers: NO_STORE });
}
