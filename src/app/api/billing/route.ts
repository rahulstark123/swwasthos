import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { billingSummary } from "@/lib/billing/service";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/billing: the current plan and the payments made. Only the clinic owner manages billing. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (viewer.role !== "OWNER") return NextResponse.json({ error: "Only the clinic owner can see billing." }, { status: 403, headers: NO_STORE });
  return NextResponse.json(await billingSummary(viewer.workspaceId), { headers: NO_STORE });
}
