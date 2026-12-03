import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { decideBooking } from "@/lib/appointment-approval";

const NO_STORE = { "Cache-Control": "no-store" };

/** POST /api/appointments/[id]/approval: approve or decline a booking that is waiting for the clinic. Body: { action }. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { action?: unknown } | null;
  if (body?.action !== "approve" && body?.action !== "decline") {
    return NextResponse.json({ error: "Choose whether to approve or decline." }, { status: 400, headers: NO_STORE });
  }

  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });

  const result = await decideBooking({ id: viewer.id, role: viewer.role, workspaceId: viewer.workspaceId }, id, body.action);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ status: result.status, paidOnline: result.paidOnline }, { headers: NO_STORE });
}
