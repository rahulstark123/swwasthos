import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { getPatientRecord } from "@/lib/patient-record";
import { workspaceIdForUser } from "@/lib/workspace";

// Patient records are personal health data: never cached by browsers or proxies.
const NO_STORE = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET /api/patients/[id]: one patient of the signed-in clinic. Other clinics' patients are never returned. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });

  const workspaceId = await workspaceIdForUser(user.id);
  if (workspaceId === null) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!UUID.test(id)) return NextResponse.json({ error: "That patient could not be found." }, { status: 404, headers: NO_STORE });

  const patient = await getPatientRecord(workspaceId, id);
  if (!patient) return NextResponse.json({ error: "That patient could not be found." }, { status: 404, headers: NO_STORE });
  return NextResponse.json(patient, { headers: NO_STORE });
}
