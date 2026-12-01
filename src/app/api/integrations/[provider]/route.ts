import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { disconnect, parseProvider } from "@/lib/integrations";

const NO_STORE = { "Cache-Control": "no-store" };

/** DELETE /api/integrations/[provider]: disconnect the signed-in person's Google or Zoho account. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const provider = parseProvider((await params).provider);
  if (!provider) return NextResponse.json({ error: "Unknown connection." }, { status: 404, headers: NO_STORE });
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  const removed = await disconnect(viewer.workspaceId, user.id, provider);
  if (!removed) return NextResponse.json({ error: "That account is not connected." }, { status: 404, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
