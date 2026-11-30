import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { planUsage } from "@/lib/plan-usage";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/plan/usage: the clinic's active patients, locations and staff, for the plan screen. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });

  return NextResponse.json(await planUsage(viewer.workspaceId), { headers: NO_STORE });
}
