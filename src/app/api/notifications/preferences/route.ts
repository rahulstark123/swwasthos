import { NextResponse, type NextRequest } from "next/server";
import { currentUser, currentUserStrict } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { alertsFor, checkAlerts, saveAlerts } from "@/lib/notifications-data";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/notifications/preferences: which alerts this person wants. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  return NextResponse.json({ alerts: await alertsFor(viewer.id) }, { headers: NO_STORE });
}

/** PUT /api/notifications/preferences: body { alerts: { newBooking, approval, cancellation } }. */
export async function PUT(request: NextRequest) {
  const user = await currentUserStrict();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as { alerts?: unknown } | null;
  const checked = checkAlerts(body?.alerts);
  if ("error" in checked) return NextResponse.json({ error: checked.error }, { status: 400, headers: NO_STORE });

  await saveAlerts(viewer.workspaceId, viewer.id, checked.value);
  return NextResponse.json({ alerts: checked.value }, { headers: NO_STORE });
}
