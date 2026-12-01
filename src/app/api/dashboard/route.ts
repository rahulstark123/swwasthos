import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { getDashboard } from "@/lib/dashboard-data";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/dashboard?outletId=: today's numbers for one outlet, or the whole clinic when no outlet is given. */
export async function GET(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });

  const data = await getDashboard(viewer.workspaceId, request.nextUrl.searchParams.get("outletId"));
  return NextResponse.json(data, { headers: NO_STORE });
}
