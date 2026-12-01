import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { integrationsFor } from "@/lib/integrations";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/integrations: the signed-in person's connected video accounts, and which are set up on the server. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  return NextResponse.json(await integrationsFor(viewer.workspaceId, user.id), { headers: NO_STORE });
}
