import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { inboxFor } from "@/lib/notifications-data";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/notifications?limit=…: this person's alerts, newest first, and how many are unread. */
export async function GET(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  const limit = Math.min(Math.max(Number(request.nextUrl.searchParams.get("limit")) || 30, 1), 100);
  return NextResponse.json(await inboxFor(viewer.id, limit), { headers: NO_STORE });
}
