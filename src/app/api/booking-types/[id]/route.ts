import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { canManageTeam, viewerFor } from "@/lib/staff-data";
import { setServiceActive } from "@/lib/services-data";

const NO_STORE = { "Cache-Control": "no-store" };

/** PATCH /api/booking-types/[id] { active }: show or hide a service on the booking page. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!canManageTeam(viewer.role)) {
    return NextResponse.json({ error: "Only the clinic owner or an administrator can change services." }, { status: 403, headers: NO_STORE });
  }
  const body = (await request.json().catch(() => null)) as { active?: unknown } | null;
  if (typeof body?.active !== "boolean") return NextResponse.json({ error: "Say whether the service is on or off." }, { status: 400, headers: NO_STORE });
  const ok = await setServiceActive(viewer.workspaceId, id, body.active);
  if (!ok) return NextResponse.json({ error: "That service could not be found." }, { status: 404, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
