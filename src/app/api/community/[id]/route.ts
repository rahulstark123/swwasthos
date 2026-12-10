import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { deleteCommunityPost } from "@/lib/community";
import { COMMUNITY_LAUNCHED } from "@/lib/feature-flags";

const NO_STORE = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** DELETE /api/community/[id]: delete a post. Its author, or an owner or administrator, may do this. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!COMMUNITY_LAUNCHED) return NextResponse.json({ error: "Not found" }, { status: 404, headers: NO_STORE });
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "That post could not be found." }, { status: 404, headers: NO_STORE });
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });

  const result = await deleteCommunityPost(viewer.workspaceId, viewer, id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
