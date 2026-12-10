import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { can, viewerFor } from "@/lib/staff-data";
import { bookAppointment, type BookingInput } from "@/lib/appointment-write";
import { phoneToStore } from "@/lib/patient-form";
import { calendarFor } from "@/lib/appointments-list";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/appointments?date=YYYY-MM-DD: the clinic's appointments for the Monday to Sunday week containing the date (default: this week). */
export async function GET(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "appointments")) return NextResponse.json({ error: "Your role cannot use appointments." }, { status: 403, headers: NO_STORE });
  const workspaceId = viewer.workspaceId;
  return NextResponse.json(await calendarFor(workspaceId, request.nextUrl.searchParams.get("date")), { headers: NO_STORE });
}
const MODES = ["IN_CLINIC", "VIDEO", "PHONE"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/**
 * POST /api/appointments: book an appointment at the front desk.
 * Body: doctorId, outletId?, bookingTypeId?, mode, startsAt (ISO), durationMin, guestName, guestPhone
 * (country code + number), guestEmail?, isNewPatient?, patientId?, note?, phoneCountry.
 * A booking marked as a new patient creates the patient record, so it appears in the Patients list.
 */
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });

  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "appointments")) return NextResponse.json({ error: "Your role cannot use appointments." }, { status: 403, headers: NO_STORE });
  const workspaceId = viewer.workspaceId;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Send the booking as JSON." }, { status: 400, headers: NO_STORE });

  const errors: Record<string, string> = {};
  const doctorId = text(body.doctorId);
  if (!UUID.test(doctorId)) errors.doctorId = "Choose a doctor.";

  const startsAt = new Date(text(body.startsAt));
  if (Number.isNaN(startsAt.getTime())) errors.startsAt = "Choose a start time.";
  else if (startsAt.getTime() < Date.now() - 5 * 60_000) errors.startsAt = "The start time is in the past.";

  const durationMin = Number(body.durationMin ?? 15);
  if (!Number.isInteger(durationMin) || durationMin < 5 || durationMin > 240) errors.durationMin = "Use a length between 5 and 240 minutes.";

  const mode = text(body.mode) || "IN_CLINIC";
  if (!(MODES as readonly string[]).includes(mode)) errors.mode = "Choose how the visit will happen.";

  const isNewPatient = body.isNewPatient === true;
  const patientId = text(body.patientId) || null;
  if (patientId && !UUID.test(patientId)) errors.patientId = "That patient could not be found.";

  const guestName = text(body.guestName);
  if (!patientId && !guestName) errors.guestName = "Enter the patient's name.";
  if (guestName.length > 80) errors.guestName = "Use 80 characters or fewer.";

  const guestPhoneRaw = text(body.guestPhone);
  const guestPhone = guestPhoneRaw ? phoneToStore(text(body.phoneCountry), guestPhoneRaw) : null;
  if (guestPhoneRaw && !guestPhone) errors.guestPhone = "Enter a valid phone number for the chosen country.";
  if (!patientId && isNewPatient && !guestPhone) errors.guestPhone = "A new patient needs a phone number.";

  const guestEmail = text(body.guestEmail).toLowerCase() || null;
  if (guestEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(guestEmail)) errors.guestEmail = "Enter a valid email address.";

  if (Object.keys(errors).length > 0) {
    return NextResponse.json({ error: "Some details need fixing.", fieldErrors: errors }, { status: 400, headers: NO_STORE });
  }

  const input: BookingInput = {
    doctorId,
    outletId: UUID.test(text(body.outletId)) ? text(body.outletId) : null,
    bookingTypeId: UUID.test(text(body.bookingTypeId)) ? text(body.bookingTypeId) : null,
    mode: mode as BookingInput["mode"],
    startsAt,
    durationMin,
    guestName,
    guestPhone,
    guestEmail,
    isNewPatient,
    patientId,
    note: text(body.note).slice(0, 500) || null,
    source: "FRONT_DESK",
  };

  const result = await bookAppointment(workspaceId, input);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json(result, { status: 201, headers: NO_STORE });
}
