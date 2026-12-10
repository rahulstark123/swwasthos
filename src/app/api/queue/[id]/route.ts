import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { can, viewerFor } from "@/lib/staff-data";
import { setQueueStatus } from "@/lib/queue-data";
import type { QueueStatusKey } from "@/lib/queue-types";

const NO_STORE = { "Cache-Control": "no-store" };
const STATUSES: QueueStatusKey[] = ["waiting", "in-room", "done"];

/** PATCH /api/queue/[id]: move a patient to waiting, in consultation, or completed. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "queue")) return NextResponse.json({ error: "Your role cannot use the queue." }, { status: 403, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as { status?: unknown } | null;
  const status = body?.status as QueueStatusKey;
  if (!STATUSES.includes(status)) return NextResponse.json({ error: "Choose waiting, in consultation or completed." }, { status: 400, headers: NO_STORE });

  const result = await setQueueStatus(viewer.workspaceId, id, status);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
