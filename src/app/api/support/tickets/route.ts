import { NextResponse, type NextRequest } from "next/server";
import { createTicket, listTickets, supportViewer } from "@/lib/support-tickets";
import type { TicketInput } from "@/lib/support-data";

const NO_STORE = { "Cache-Control": "no-store" };
const text = (v: unknown) => (typeof v === "string" ? v : "");

/** GET /api/support/tickets: the clinic's support tickets, most recent first. */
export async function GET() {
  const viewer = await supportViewer();
  if (!viewer.ok) return NextResponse.json({ error: viewer.error }, { status: viewer.status, headers: NO_STORE });
  const tickets = await listTickets(viewer.workspaceId);
  return NextResponse.json({ tickets }, { headers: NO_STORE });
}

/** POST /api/support/tickets: open a ticket with support. */
export async function POST(request: NextRequest) {
  const viewer = await supportViewer();
  if (!viewer.ok) return NextResponse.json({ error: viewer.error }, { status: viewer.status, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the ticket as JSON." }, { status: 400, headers: NO_STORE });

  // Unknown categories and priorities are sent back as field errors by validateTicket, so pass them through as text.
  const input: TicketInput = {
    subject: text(body.subject),
    category: text(body.category),
    priority: text(body.priority),
    description: text(body.description),
    contactName: text(body.contactName),
    contactPhone: text(body.contactPhone),
  };

  const result = await createTicket(viewer.workspaceId, viewer.profileId, input);
  if (!result.ok) {
    return NextResponse.json({ error: result.error, fieldErrors: result.fieldErrors }, { status: result.status, headers: NO_STORE });
  }
  return NextResponse.json({ ticket: result.value }, { status: 201, headers: NO_STORE });
}
