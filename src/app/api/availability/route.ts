import { NextResponse, type NextRequest } from "next/server";
import { currentUser, currentUserStrict } from "@/lib/auth/session";
import { can, viewerFor } from "@/lib/staff-data";
import { availabilityFor, canEditDoctor, checkRules, checkWeekly, doctorsFor, locationAllowed, saveHours } from "@/lib/availability-data";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/availability?doctorId=…: one doctor's weekly hours, booking rules and days off. */
export async function GET(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "appointments")) return NextResponse.json({ error: "Your role cannot use appointments." }, { status: 403, headers: NO_STORE });
  const doctorId = request.nextUrl.searchParams.get("doctorId");
  return NextResponse.json(await availabilityFor(viewer.workspaceId, doctorId), { headers: NO_STORE });
}

/**
 * PUT /api/availability: save one location's weekly hours and the doctor's booking rules.
 * Body: { doctorId, locationId ("online" or an outlet id), weekly: { "1": [{ start, end }] }, rules: { minNoticeHours, maxDaysAhead, bufferMin } }
 */
export async function PUT(request: NextRequest) {
  const user = await currentUserStrict();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "appointments")) return NextResponse.json({ error: "Your role cannot use appointments." }, { status: 403, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the hours as JSON." }, { status: 400, headers: NO_STORE });

  const doctorId = typeof body.doctorId === "string" ? body.doctorId : "";
  const locationId = typeof body.locationId === "string" ? body.locationId : "";
  const doctor = (await doctorsFor(viewer.workspaceId)).find((d) => d.id === doctorId);
  if (!doctor) return NextResponse.json({ error: "That doctor is not in this clinic." }, { status: 404, headers: NO_STORE });
  if (!canEditDoctor(viewer, doctor.profileId)) {
    return NextResponse.json({ error: "Only the clinic owner, an administrator or the doctor can change these hours." }, { status: 403, headers: NO_STORE });
  }
  if (!locationAllowed(doctor, locationId)) {
    return NextResponse.json({ error: "Pick a location this doctor works from." }, { status: 400, headers: NO_STORE });
  }

  const weekly = checkWeekly(body.weekly);
  if ("error" in weekly) return NextResponse.json({ error: weekly.error }, { status: 400, headers: NO_STORE });
  const rules = checkRules(body.rules);
  if ("error" in rules) return NextResponse.json({ error: rules.error }, { status: 400, headers: NO_STORE });

  await saveHours(viewer.workspaceId, doctor.id, locationId, weekly.value, rules.value);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
