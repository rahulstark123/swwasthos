import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { getPatientRecord } from "@/lib/patient-record";
import { deletePatient, updatePatient } from "@/lib/patient-edit";
import type { RegisterPatientInput } from "@/lib/patient-form";
import { can, isOwnerOrAdministrator, viewerFor } from "@/lib/staff-data";

// Patient records are personal health data: never cached by browsers or proxies.
const NO_STORE = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET /api/patients/[id]: one patient of the signed-in clinic. Other clinics' patients are never returned. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });

  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "patients")) return NextResponse.json({ error: "Your role cannot use patients." }, { status: 403, headers: NO_STORE });
  const workspaceId = viewer.workspaceId;
  if (!UUID.test(id)) return NextResponse.json({ error: "That patient could not be found." }, { status: 404, headers: NO_STORE });

  const patient = await getPatientRecord(workspaceId, id);
  if (!patient) return NextResponse.json({ error: "That patient could not be found." }, { status: 404, headers: NO_STORE });
  return NextResponse.json(patient, { headers: NO_STORE });
}

const text = (v: unknown) => (typeof v === "string" ? v : "");

/** PUT /api/patients/[id]: change a patient's details. Any signed-in member of the clinic can do this. */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "patients")) return NextResponse.json({ error: "Your role cannot use patients." }, { status: 403, headers: NO_STORE });
  const workspaceId = viewer.workspaceId;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the patient details as JSON." }, { status: 400, headers: NO_STORE });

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
    allergies: "",
    conditions: "",
  };
  const result = await updatePatient(workspaceId, id, input);
  if (!result.ok) return NextResponse.json({ error: result.error, fieldErrors: result.fieldErrors }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

/** DELETE /api/patients/[id]: remove a patient with no visit or bill history. Owners and administrators only. */
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!isOwnerOrAdministrator(viewer.role)) {
    return NextResponse.json({ error: "Only the clinic owner or an administrator can delete a patient." }, { status: 403, headers: NO_STORE });
  }
  const result = await deletePatient(viewer.workspaceId, id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
