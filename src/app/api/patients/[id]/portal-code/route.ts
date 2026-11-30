import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { issuePortalCode } from "@/lib/portal-link";

const NO_STORE = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/patients/[id]/portal-code: issues a one-time code so this patient can link their portal login.
 * The code is returned once; only its hash is stored.
 */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  if (!UUID.test(id)) return NextResponse.json({ error: "That patient could not be found." }, { status: 404, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });

  const issued = await issuePortalCode(viewer.workspaceId, id, user.id);
  if (issued === "not-found") return NextResponse.json({ error: "That patient could not be found." }, { status: 404, headers: NO_STORE });
  return NextResponse.json({ code: issued.code, expiresAt: issued.expiresAt.toISOString() }, { status: 201, headers: NO_STORE });
}
