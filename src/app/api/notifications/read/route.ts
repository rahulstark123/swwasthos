import { NextResponse, type NextRequest } from "next/server";
import { currentUserStrict } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { markRead } from "@/lib/notifications-data";

const NO_STORE = { "Cache-Control": "no-store" };

/** POST /api/notifications/read: body { ids?: string[] }. Marks those alerts read, or all of them when no ids are sent. */
export async function POST(request: NextRequest) {
  const user = await currentUserStrict();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });

  const body = (await request.json().catch(() => ({}))) as { ids?: unknown };
  const ids = Array.isArray(body.ids) ? body.ids.filter((x): x is string => typeof x === "string").slice(0, 100) : null;
  await markRead(viewer.id, ids);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
