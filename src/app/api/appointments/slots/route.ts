import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { can, viewerFor } from "@/lib/staff-data";
import { freeSlotsForClinic } from "@/lib/front-desk-slots";
import type { VisitMode } from "@/lib/booking-data";

const NO_STORE = { "Cache-Control": "no-store" };
const MODES: readonly VisitMode[] = ["in-clinic", "video", "phone"];

/**
 * GET /api/appointments/slots?typeId=&mode=&outletId=&date=YYYY-MM-DD: the free start times for a service on one
 * day, for the front desk's New booking dialog. Same hours and booked times as the public booking page.
 */
export async function GET(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "appointments")) return NextResponse.json({ error: "Your role cannot use appointments." }, { status: 403, headers: NO_STORE });
  const workspaceId = viewer.workspaceId;

  const params = request.nextUrl.searchParams;
  const mode = params.get("mode") ?? "";
  if (!(MODES as readonly string[]).includes(mode)) {
    return NextResponse.json({ error: "Choose how the visit will happen." }, { status: 400, headers: NO_STORE });
  }
  const result = await freeSlotsForClinic(workspaceId, {
    typeId: params.get("typeId") ?? "",
    mode: mode as VisitMode,
    outletId: params.get("outletId") || null,
    date: params.get("date") ?? "",
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ slots: result.slots }, { headers: NO_STORE });
}
