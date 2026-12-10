import { NextResponse, type NextRequest } from "next/server";
import { currentUserStrict } from "@/lib/auth/session";
import { can, viewerFor } from "@/lib/staff-data";
import { addDayOff, canEditDoctor, checkDate, clinicToday, doctorsFor, removeDayOff } from "@/lib/availability-data";

const NO_STORE = { "Cache-Control": "no-store" };

/** POST /api/availability/days-off: mark a doctor unavailable on one date. Body: { doctorId, date, reason }. */
export async function POST(request: NextRequest) {
  const user = await currentUserStrict();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "appointments")) return NextResponse.json({ error: "Your role cannot use appointments." }, { status: 403, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the day off as JSON." }, { status: 400, headers: NO_STORE });

  const doctorId = typeof body.doctorId === "string" ? body.doctorId : "";
  const doctor = (await doctorsFor(viewer.workspaceId)).find((d) => d.id === doctorId);
  if (!doctor) return NextResponse.json({ error: "That doctor is not in this clinic." }, { status: 404, headers: NO_STORE });
  if (!canEditDoctor(viewer, doctor.profileId)) {
    return NextResponse.json({ error: "Only the clinic owner, an administrator or the doctor can add days off." }, { status: 403, headers: NO_STORE });
  }

  const date = checkDate(body.date, await clinicToday(viewer.workspaceId));
  if ("error" in date) return NextResponse.json({ error: date.error }, { status: 400, headers: NO_STORE });
  const reason = typeof body.reason === "string" ? body.reason.slice(0, 200) : "";

  const result = await addDayOff(viewer.workspaceId, doctor.id, date.value, reason);
  if (result === "taken") return NextResponse.json({ error: "That day is already marked off." }, { status: 409, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { status: 201, headers: NO_STORE });
}

/** DELETE /api/availability/days-off?doctorId=…&id=…: bring a day back. */
export async function DELETE(request: NextRequest) {
  const user = await currentUserStrict();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "appointments")) return NextResponse.json({ error: "Your role cannot use appointments." }, { status: 403, headers: NO_STORE });

  const doctorId = request.nextUrl.searchParams.get("doctorId") ?? "";
  const id = request.nextUrl.searchParams.get("id") ?? "";
  const doctor = (await doctorsFor(viewer.workspaceId)).find((d) => d.id === doctorId);
  if (!doctor) return NextResponse.json({ error: "That doctor is not in this clinic." }, { status: 404, headers: NO_STORE });
  if (!canEditDoctor(viewer, doctor.profileId)) {
    return NextResponse.json({ error: "Only the clinic owner, an administrator or the doctor can remove days off." }, { status: 403, headers: NO_STORE });
  }

  const removed = await removeDayOff(viewer.workspaceId, doctor.id, id);
  if (!removed) return NextResponse.json({ error: "That day off was not found." }, { status: 404, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
