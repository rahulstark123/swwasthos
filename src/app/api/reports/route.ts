import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { getReports } from "@/lib/reports-server";
import { RANGE_DAYS } from "@/lib/reports-data";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/reports?outletId=&days=7|30|91&doctorId=: the clinic's reports, counted from its records. */
export async function GET(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  // The menu hides Reports from receptionists; the data is refused here too.
  if (viewer.role === "RECEPTIONIST") return NextResponse.json({ error: "Your role cannot see reports." }, { status: 403, headers: NO_STORE });

  const params = request.nextUrl.searchParams;
  const days = Number(params.get("days"));
  const data = await getReports(viewer.workspaceId, {
    outletId: params.get("outletId"),
    days: RANGE_DAYS.includes(days) ? days : 30,
    doctorId: params.get("doctorId"),
  });
  return NextResponse.json(data, { headers: NO_STORE });
}
