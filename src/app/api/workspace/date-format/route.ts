import { NextResponse, type NextRequest } from "next/server";
import { currentUserStrict } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { viewerFor } from "@/lib/staff-data";
import { isDateFormat } from "@/lib/date-format";

const NO_STORE = { "Cache-Control": "no-store" };
const MANAGER_ROLES = ["OWNER", "ADMIN"];

/** PUT /api/workspace/date-format: body { dateFormat: "DD/MM/YYYY" }. Sets how dates look for everyone in the clinic. Owners and administrators only. */
export async function PUT(request: NextRequest) {
  const user = await currentUserStrict();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!MANAGER_ROLES.includes(viewer.role)) {
    return NextResponse.json({ error: "Only the clinic owner or an administrator can change the date format." }, { status: 403, headers: NO_STORE });
  }

  const body = (await request.json().catch(() => null)) as { dateFormat?: unknown } | null;
  if (!isDateFormat(body?.dateFormat)) {
    return NextResponse.json({ error: "Choose a date format from the list.", fieldErrors: { dateFormat: "Choose a date format from the list." } }, { status: 400, headers: NO_STORE });
  }

  await db.workspace.update({ where: { id: viewer.workspaceId }, data: { dateFormat: body.dateFormat } });
  return NextResponse.json({ dateFormat: body.dateFormat }, { headers: NO_STORE });
}
