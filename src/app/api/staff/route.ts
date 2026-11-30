import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { canManageTeam, listStaff, viewerFor } from "@/lib/staff-data";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/staff: the clinic's team and pending invitations. Owners and administrators only. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });

  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!canManageTeam(viewer.role)) {
    return NextResponse.json({ error: "Only the clinic owner or an administrator can see the team." }, { status: 403, headers: NO_STORE });
  }

  const data = await listStaff(viewer.workspaceId, { id: viewer.id, role: viewer.role, profileId: viewer.profileId });
  return NextResponse.json(data, { headers: NO_STORE });
}
