import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { searchClinic } from "@/lib/search-data";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/search?q=…: patients, invoices, staff and pages in this person's clinic that match the text. */
export async function GET(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  const results = await searchClinic(viewer.workspaceId, viewer.permissions, request.nextUrl.searchParams.get("q") ?? "");
  return NextResponse.json({ results }, { headers: NO_STORE });
}
