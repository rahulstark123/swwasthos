import { NextResponse, type NextRequest } from "next/server";
import { getTicket, setClinicStatus, supportViewer } from "@/lib/support-tickets";
import { isUuid } from "@/lib/invoice-form";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/support/tickets/[id]: one ticket with all its replies. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await supportViewer();
  if (!viewer.ok) return NextResponse.json({ error: viewer.error }, { status: viewer.status, headers: NO_STORE });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "That ticket was not found." }, { status: 404, headers: NO_STORE });

  const ticket = await getTicket(viewer.workspaceId, id);
  if (!ticket) return NextResponse.json({ error: "That ticket was not found." }, { status: 404, headers: NO_STORE });
  return NextResponse.json({ ticket }, { headers: NO_STORE });
}

/** PATCH /api/support/tickets/[id]: the clinic marks the ticket resolved, or reopens it. Body: { status }. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await supportViewer();
  if (!viewer.ok) return NextResponse.json({ error: viewer.error }, { status: viewer.status, headers: NO_STORE });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "That ticket was not found." }, { status: 404, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as { status?: unknown } | null;
  if (body?.status !== "RESOLVED" && body?.status !== "OPEN") {
    return NextResponse.json({ error: "A ticket can only be marked resolved or reopened." }, { status: 400, headers: NO_STORE });
  }

  const result = await setClinicStatus(viewer.workspaceId, id, body.status);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json(result.value, { headers: NO_STORE });
}
