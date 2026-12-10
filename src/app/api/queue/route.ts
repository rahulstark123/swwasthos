import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { can, viewerFor } from "@/lib/staff-data";
import { addWalkIn, checkInVisit, getQueueView } from "@/lib/queue-data";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * GET /api/queue?outletId=&date=: one outlet's queue for a date (today if no date is given), and the
 * visits booked there that day. Past dates are refused.
 */
export async function GET(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "queue")) return NextResponse.json({ error: "Your role cannot use the queue." }, { status: 403, headers: NO_STORE });

  const params = request.nextUrl.searchParams;
  const result = await getQueueView(viewer.workspaceId, params.get("outletId") ?? "", params.get("date"));
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json(result.view, { headers: NO_STORE });
}

const text = (v: unknown) => (typeof v === "string" ? v : "");

/**
 * POST /api/queue: add a patient to a day's queue.
 * action "walk-in": pick a patient already in the clinic (a future date issues a token in advance).
 * action "check-in": check in a visit booked for today.
 */
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "queue")) return NextResponse.json({ error: "Your role cannot use the queue." }, { status: 403, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the request as JSON." }, { status: 400, headers: NO_STORE });

  const outletId = text(body.outletId);
  const result =
    body.action === "walk-in"
      ? await addWalkIn(viewer.workspaceId, {
          outletId,
          patientId: text(body.patientId),
          doctorId: text(body.doctorId) || null,
          reason: text(body.reason),
          date: text(body.date) || null,
        })
      : body.action === "check-in"
        ? await checkInVisit(viewer.workspaceId, {
            outletId,
            appointmentId: text(body.appointmentId),
            patientId: text(body.patientId) || null,
          })
        : null;

  if (!result) return NextResponse.json({ error: "Choose what to add to the queue." }, { status: 400, headers: NO_STORE });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  const extra = "serviceDate" in result ? { token: result.token, serviceDate: result.serviceDate } : {};
  return NextResponse.json({ id: result.id, ...extra }, { status: 201, headers: NO_STORE });
}
