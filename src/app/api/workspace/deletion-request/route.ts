import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { cancelDeletionRequest, createDeletionRequest, openDeletionRequest, REASON_MAX } from "@/lib/deletion-request";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET: whether the clinic has a deletion request open, and whether this person can ask for one. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });

  const request = await openDeletionRequest(viewer.workspaceId);
  return NextResponse.json({ request, isOwner: viewer.role === "OWNER" }, { headers: NO_STORE });
}

/** POST: the clinic owner asks for the clinic to be deleted. The team reviews it; nothing is deleted here. */
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (viewer.role !== "OWNER") return NextResponse.json({ error: "Only the clinic owner can request deletion." }, { status: 403, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as { reason?: unknown; confirmed?: unknown } | null;
  if (!body || body.confirmed !== true) {
    return NextResponse.json({ error: "Confirm that you understand deletion cannot be undone once processed." }, { status: 400, headers: NO_STORE });
  }
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (reason.length > REASON_MAX) {
    return NextResponse.json({ error: `Keep the reason to ${REASON_MAX} characters or fewer.` }, { status: 400, headers: NO_STORE });
  }

  const created = await createDeletionRequest(viewer.workspaceId, user.id, reason || null);
  if (!created) {
    return NextResponse.json({ error: "A deletion request is already open for this clinic." }, { status: 409, headers: NO_STORE });
  }
  return NextResponse.json(created, { status: 201, headers: NO_STORE });
}

/** DELETE: the owner withdraws the open request. */
export async function DELETE() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (viewer.role !== "OWNER") return NextResponse.json({ error: "Only the clinic owner can cancel a deletion request." }, { status: 403, headers: NO_STORE });

  const cancelled = await cancelDeletionRequest(viewer.workspaceId);
  if (!cancelled) return NextResponse.json({ error: "There is no open deletion request to cancel." }, { status: 404, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
