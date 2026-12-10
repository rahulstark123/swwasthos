import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { createCommunityPost, staffCommunity } from "@/lib/community";
import { COMMUNITY_LAUNCHED } from "@/lib/feature-flags";

/** A fresh response each time: a response body can only be read once. */
const off = () => NextResponse.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/community: the clinic community as staff see it (posts and how many patients are in it). */
export async function GET() {
  if (!COMMUNITY_LAUNCHED) return off();
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });

  const community = await staffCommunity(viewer.workspaceId, viewer);
  if (!community) return NextResponse.json({ error: "You do not have access to the community." }, { status: 403, headers: NO_STORE });
  return NextResponse.json(community, { headers: NO_STORE });
}

/** POST /api/community: post an update to the community. Needs the Community permission. */
export async function POST(request: NextRequest) {
  if (!COMMUNITY_LAUNCHED) return off();
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the post as JSON." }, { status: 400, headers: NO_STORE });

  const result = await createCommunityPost(viewer.workspaceId, viewer, {
    title: typeof body.title === "string" ? body.title : "",
    body: typeof body.body === "string" ? body.body : "",
  });
  if (!result.ok) return NextResponse.json({ error: result.error, fieldErrors: result.fieldErrors }, { status: result.status, headers: NO_STORE });
  return NextResponse.json(result.value, { status: 201, headers: NO_STORE });
}
