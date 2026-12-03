import { NextResponse } from "next/server";
import { currentUserStrict } from "@/lib/auth/session";
import { viewerFor, canManageTeam } from "@/lib/staff-data";
import { razorpayWebhookDetails, resetRazorpayWebhook } from "@/lib/razorpay-account";

const NO_STORE = { "Cache-Control": "no-store" };

/** Owners and administrators only. Returns the webhook address and secret, or an error response. */
async function managerOrError() {
  const user = await currentUserStrict();
  if (!user) return { error: NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE }) };
  const viewer = await viewerFor(user.id);
  if (!viewer) return { error: NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE }) };
  if (!canManageTeam(viewer.role)) {
    return { error: NextResponse.json({ error: "Only the clinic owner or an administrator can see the Razorpay webhook." }, { status: 403, headers: NO_STORE }) };
  }
  return { workspaceId: viewer.workspaceId };
}

const NOT_CONNECTED = { error: "Connect Razorpay first." };

/** GET /api/integrations/razorpay/webhook: the address and secret to enter in the Razorpay dashboard. */
export async function GET() {
  const check = await managerOrError();
  if ("error" in check) return check.error;
  const details = await razorpayWebhookDetails(check.workspaceId);
  if (!details) return NextResponse.json(NOT_CONNECTED, { status: 404, headers: NO_STORE });
  return NextResponse.json(details, { headers: NO_STORE });
}

/** POST /api/integrations/razorpay/webhook: a new address and secret. The old ones stop working. */
export async function POST() {
  const check = await managerOrError();
  if ("error" in check) return check.error;
  const details = await resetRazorpayWebhook(check.workspaceId);
  if (!details) return NextResponse.json(NOT_CONNECTED, { status: 404, headers: NO_STORE });
  return NextResponse.json(details, { headers: NO_STORE });
}
