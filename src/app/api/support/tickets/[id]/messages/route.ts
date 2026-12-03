import { NextResponse, type NextRequest } from "next/server";
import { addReply, supportViewer } from "@/lib/support-tickets";
import { isUuid } from "@/lib/invoice-form";

const NO_STORE = { "Cache-Control": "no-store" };

/** POST /api/support/tickets/[id]/messages: the clinic replies on a ticket. Body: { body }. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await supportViewer();
  if (!viewer.ok) return NextResponse.json({ error: viewer.error }, { status: viewer.status, headers: NO_STORE });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "That ticket was not found." }, { status: 404, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as { body?: unknown } | null;
  const text = typeof body?.body === "string" ? body.body : "";

  const result = await addReply(viewer.workspaceId, id, viewer.profileId, viewer.authorName, text);
  if (!result.ok) {
    return NextResponse.json({ error: result.error, fieldErrors: result.fieldErrors }, { status: result.status, headers: NO_STORE });
  }
  return NextResponse.json({ message: result.value }, { status: 201, headers: NO_STORE });
}
