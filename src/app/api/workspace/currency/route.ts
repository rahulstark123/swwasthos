import { NextResponse, type NextRequest } from "next/server";
import { currentUserStrict } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { viewerFor } from "@/lib/staff-data";
import { isCurrencyCode } from "@/lib/money";

const NO_STORE = { "Cache-Control": "no-store" };
const MANAGER_ROLES = ["OWNER", "ADMIN"];

/** PUT /api/workspace/currency: body { currency: "USD" }. Sets the currency every amount in the clinic uses. Owners and administrators only. */
export async function PUT(request: NextRequest) {
  const user = await currentUserStrict();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!MANAGER_ROLES.includes(viewer.role)) {
    return NextResponse.json({ error: "Only the clinic owner or an administrator can change the currency." }, { status: 403, headers: NO_STORE });
  }

  const body = (await request.json().catch(() => null)) as { currency?: unknown } | null;
  const currency = typeof body?.currency === "string" ? body.currency.trim().toUpperCase() : "";
  if (!isCurrencyCode(currency)) {
    return NextResponse.json({ error: "Choose a currency from the list.", fieldErrors: { currency: "Choose a currency from the list." } }, { status: 400, headers: NO_STORE });
  }

  await db.workspace.update({ where: { id: viewer.workspaceId }, data: { currency } });
  return NextResponse.json({ currency }, { headers: NO_STORE });
}
