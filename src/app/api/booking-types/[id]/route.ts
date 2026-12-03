import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { canManageTeam, viewerFor } from "@/lib/staff-data";
import { deleteService, setServiceActive, updateService } from "@/lib/services-data";
import { readServiceInput } from "@/lib/services-shared";
import { prepareUpiQr } from "@/lib/payment-settings";

const NO_STORE = { "Cache-Control": "no-store" };

/** Signed-in owners and administrators only. Returns the clinic to act on, or the response to send back. */
async function managerFor(): Promise<{ response: NextResponse } | { workspaceId: number }> {
  const user = await currentUser();
  if (!user) return { response: NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE }) };
  const viewer = await viewerFor(user.id);
  if (!viewer) return { response: NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE }) };
  if (!canManageTeam(viewer.role)) {
    return { response: NextResponse.json({ error: "Only the clinic owner or an administrator can change services." }, { status: 403, headers: NO_STORE }) };
  }
  return { workspaceId: viewer.workspaceId };
}

/** PATCH /api/booking-types/[id] { active }: show or hide a service on the booking page. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const guard = await managerFor();
  if ("response" in guard) return guard.response;
  const body = (await request.json().catch(() => null)) as { active?: unknown } | null;
  if (typeof body?.active !== "boolean") return NextResponse.json({ error: "Say whether the service is on or off." }, { status: 400, headers: NO_STORE });
  const ok = await setServiceActive(guard.workspaceId, id, body.active);
  if (!ok) return NextResponse.json({ error: "That service could not be found." }, { status: 404, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

/** PUT /api/booking-types/[id]: replace a service's details. */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const guard = await managerFor();
  if ("response" in guard) return guard.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the service as JSON." }, { status: 400, headers: NO_STORE });
  const qr = await prepareUpiQr(body.upiQr);
  if (!qr.ok) return NextResponse.json({ error: qr.error, fieldErrors: { upiQr: qr.error } }, { status: 400, headers: NO_STORE });
  const result = await updateService(guard.workspaceId, id, { ...readServiceInput(body), upiQr: qr.value });
  if (!result.ok) return NextResponse.json({ error: result.error, fieldErrors: result.fieldErrors }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

/** DELETE /api/booking-types/[id]: remove a service that has no bookings. */
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const guard = await managerFor();
  if ("response" in guard) return guard.response;
  const result = await deleteService(guard.workspaceId, id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
