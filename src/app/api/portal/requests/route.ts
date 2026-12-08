import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { portalFor } from "@/lib/portal-data";
import { requestPortalVisit } from "@/lib/portal-requests";

const NO_STORE = { "Cache-Control": "no-store" };

/** POST /api/portal/requests: the signed-in patient asks their clinic for a visit. The clinic confirms it. */
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the request as JSON." }, { status: 400, headers: NO_STORE });
  const text = (key: string) => (typeof body[key] === "string" ? (body[key] as string) : "");

  const view = await portalFor(user.id);
  if (!view) return NextResponse.json({ error: "Your login is not linked to a clinic record yet." }, { status: 404, headers: NO_STORE });

  const result = await requestPortalVisit(user.id, view.patient.id, {
    doctorId: text("doctorId"),
    date: text("date"),
    slot: text("slot"),
    reason: text("reason"),
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ id: result.id, startsAt: result.startsAt }, { status: 201, headers: NO_STORE });
}
