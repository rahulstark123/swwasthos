import { NextResponse, type NextRequest } from "next/server";
import { currentUser, currentUserStrict } from "@/lib/auth/session";
import { canManageTeam, viewerFor } from "@/lib/staff-data";
import { checkUpiId, prepareUpiQr, savedUpi, saveUpi } from "@/lib/payment-settings";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/integrations/upi: the clinic's saved UPI ID and QR code. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  return NextResponse.json({ ...(await savedUpi(viewer.workspaceId)), canManage: canManageTeam(viewer.role) }, { headers: NO_STORE });
}

/** PUT /api/integrations/upi: save the UPI ID and/or QR code. Owners and administrators only. */
export async function PUT(request: NextRequest) {
  const user = await currentUserStrict();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!canManageTeam(viewer.role)) return NextResponse.json({ error: "Only the clinic owner or an administrator can change payment details." }, { status: 403, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as { upiId?: unknown; upiQr?: unknown } | null;
  if (!body) return NextResponse.json({ error: "Send the UPI details as JSON." }, { status: 400, headers: NO_STORE });

  const id = checkUpiId(body.upiId);
  if (!id.ok) return NextResponse.json({ error: id.error, fieldErrors: { upiId: id.error } }, { status: 400, headers: NO_STORE });
  const qr = await prepareUpiQr(body.upiQr);
  if (!qr.ok) return NextResponse.json({ error: qr.error, fieldErrors: { upiQr: qr.error } }, { status: 400, headers: NO_STORE });

  await saveUpi(viewer.workspaceId, { upiId: id.value, upiQr: qr.value });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
