import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { listProductUpdates } from "@/lib/updates-data";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/updates: What's new entries. Any signed-in person can read them. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const updates = await listProductUpdates();
  return NextResponse.json({ updates }, { headers: NO_STORE });
}
