import { NextResponse, type NextRequest } from "next/server";
import { currentUser, currentUserStrict } from "@/lib/auth/session";
import { viewerFor, canManageTeam } from "@/lib/staff-data";
import { connectRazorpay, disconnectRazorpay, razorpayStatus } from "@/lib/razorpay-account";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/integrations/razorpay: whether the clinic's Razorpay account is connected. Never returns the secret. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  return NextResponse.json({ ...(await razorpayStatus(viewer.workspaceId)), canManage: canManageTeam(viewer.role) }, { headers: NO_STORE });
}

/** PUT /api/integrations/razorpay: connect the clinic's Razorpay account. Owners and administrators only. */
export async function PUT(request: NextRequest) {
  const user = await currentUserStrict();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!canManageTeam(viewer.role)) return NextResponse.json({ error: "Only the clinic owner or an administrator can connect Razorpay." }, { status: 403, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as { keyId?: unknown; keySecret?: unknown } | null;
  const keyId = typeof body?.keyId === "string" ? body.keyId : "";
  const keySecret = typeof body?.keySecret === "string" ? body.keySecret : "";
  const result = await connectRazorpay(viewer.workspaceId, viewer.profileId, { keyId, keySecret });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

/** DELETE /api/integrations/razorpay: disconnect. New payments stop going to that account. Owners and administrators only. */
export async function DELETE() {
  const user = await currentUserStrict();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!canManageTeam(viewer.role)) return NextResponse.json({ error: "Only the clinic owner or an administrator can disconnect Razorpay." }, { status: 403, headers: NO_STORE });
  await disconnectRazorpay(viewer.workspaceId);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
