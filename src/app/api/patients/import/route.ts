import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { can, viewerFor } from "@/lib/staff-data";
import { runPatientImport } from "@/lib/patient-import-run";
import { IMPORT_MAX_ROWS } from "@/lib/patient-import";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * POST /api/patients/import: check a batch of patient rows, and with commit true save the good ones.
 * Body: { rows: [{ line, fullName, dateOfBirth, sex, phone, email, bloodGroup, emergencyName,
 * emergencyRelation, emergencyPhone, allergies, conditions }], commit: boolean }
 */
export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "patients")) return NextResponse.json({ error: "Your role cannot use patients." }, { status: 403, headers: NO_STORE });
  const workspaceId = viewer.workspaceId;

  const body = (await request.json().catch(() => null)) as { rows?: unknown; commit?: unknown } | null;
  if (!body || !Array.isArray(body.rows)) return NextResponse.json({ error: "Send the rows to import." }, { status: 400, headers: NO_STORE });
  if (body.rows.length === 0) return NextResponse.json({ error: "There are no patient rows to import." }, { status: 400, headers: NO_STORE });
  if (body.rows.length > IMPORT_MAX_ROWS) {
    return NextResponse.json({ error: `Import up to ${IMPORT_MAX_ROWS} patients at a time.` }, { status: 400, headers: NO_STORE });
  }
  const rows = body.rows.filter((r): r is Record<string, unknown> => typeof r === "object" && r !== null);

  const summary = await runPatientImport(workspaceId, rows, body.commit === true);
  return NextResponse.json(summary, { headers: NO_STORE });
}
