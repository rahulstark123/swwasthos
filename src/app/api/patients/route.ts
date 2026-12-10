import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { can, viewerFor } from "@/lib/staff-data";
import { DEFAULT_PATIENT_PAGE_SIZE } from "@/lib/patient-types";
import { listPatients } from "@/lib/patient-data";
import { parseList, phoneToStore, validateRegisterPatient, type RegisterPatientInput } from "@/lib/patient-form";
import { createPatient, findPatientByContact } from "@/lib/patient-write";
import { patientRoom } from "@/lib/billing/capacity";

// Patient records are personal health data: never cached by browsers or proxies.
const NO_STORE = { "Cache-Control": "no-store" };

const MAX_PAGE_SIZE = 50;

/**
 * GET /api/patients?q=&allergies=1&page=1&pageSize=10
 * The signed-in clinic's patients, one page at a time. The clinic is taken from the session, never from the URL.
 */
export async function GET(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });

  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "patients")) return NextResponse.json({ error: "Your role cannot use patients." }, { status: 403, headers: NO_STORE });
  const workspaceId = viewer.workspaceId;

  const params = request.nextUrl.searchParams;
  const q = (params.get("q") ?? "").slice(0, 100);
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const requested = Number.parseInt(params.get("pageSize") ?? "", 10);
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.isFinite(requested) ? requested : DEFAULT_PATIENT_PAGE_SIZE));

  const data = await listPatients(workspaceId, {
    q,
    allergiesOnly: params.get("allergies") === "1",
    page,
    pageSize,
  });
  return NextResponse.json(data, { headers: NO_STORE });
}

const text = (v: unknown) => (typeof v === "string" ? v : "");

/**
 * POST /api/patients: register a new patient in the signed-in clinic.
 * If someone with the same phone or email is already registered, the request is refused with that
 * record, unless the caller sends allowDuplicate: true after the front desk has confirmed it.
 */
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });

  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "patients")) return NextResponse.json({ error: "Your role cannot use patients." }, { status: 403, headers: NO_STORE });
  const workspaceId = viewer.workspaceId;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Send the patient details as JSON." }, { status: 400, headers: NO_STORE });
  }

  const input: RegisterPatientInput = {
    fullName: text(body.fullName).trim(),
    dateOfBirth: text(body.dateOfBirth),
    sex: text(body.sex) || "UNKNOWN",
    phoneCountry: text(body.phoneCountry),
    phone: text(body.phone),
    email: text(body.email).trim(),
    bloodGroup: text(body.bloodGroup),
    emergencyName: text(body.emergencyName),
    emergencyRelation: text(body.emergencyRelation),
    emergencyPhoneCountry: text(body.emergencyPhoneCountry),
    emergencyPhone: text(body.emergencyPhone),
    allergies: text(body.allergies),
    conditions: text(body.conditions),
  };

  const fieldErrors = validateRegisterPatient(input);
  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json({ error: "Some details need fixing.", fieldErrors }, { status: 400, headers: NO_STORE });
  }

  const phone = phoneToStore(input.phoneCountry, input.phone);
  const email = input.email ? input.email.toLowerCase() : null;

  if (body.allowDuplicate !== true) {
    const duplicate = await findPatientByContact(workspaceId, phone, email);
    if (duplicate) {
      return NextResponse.json(
        { error: "A patient with this phone number or email is already registered.", duplicate },
        { status: 409, headers: NO_STORE },
      );
    }
  }

  const emergency = input.emergencyName.trim()
    ? {
        name: input.emergencyName.trim(),
        relation: input.emergencyRelation.trim(),
        phone: phoneToStore(input.emergencyPhoneCountry, input.emergencyPhone) ?? "",
      }
    : null;

  const room = await patientRoom(workspaceId);
  if (room.left !== null && room.left <= 0) return NextResponse.json({ error: room.message }, { status: 409, headers: NO_STORE });

  const created = await createPatient({
    workspaceId,
    fullName: input.fullName,
    dateOfBirth: input.dateOfBirth ? new Date(`${input.dateOfBirth}T00:00:00Z`) : null,
    sex: input.sex as "FEMALE" | "MALE" | "OTHER" | "UNKNOWN",
    phone,
    email,
    bloodGroup: input.bloodGroup || null,
    emergency,
    allergies: parseList(input.allergies),
    conditions: parseList(input.conditions),
  });

  return NextResponse.json(created, { status: 201, headers: NO_STORE });
}
