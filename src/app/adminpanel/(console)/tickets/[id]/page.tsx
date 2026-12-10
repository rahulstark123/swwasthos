import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { replyToTicket, setTicketStatus } from "../../../actions";
import { PageHeader, Panel, StatusBadge, fmtDateTime, inputClass, buttonClass } from "../../admin-ui";

const STATUSES = [
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "WAITING_FOR_YOU", label: "Waiting for clinic" },
  { value: "RESOLVED", label: "Resolved" },
];

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ticket = await db.supportTicket.findUnique({
    where: { id },
    select: {
      id: true,
      number: true,
      subject: true,
      category: true,
      priority: true,
      status: true,
      contactName: true,
      contactPhone: true,
      createdAt: true,
      workspace: { select: { id: true, name: true, contactEmail: true } },
      messages: { orderBy: { createdAt: "asc" }, select: { id: true, fromSupport: true, authorName: true, body: true, createdAt: true } },
    },
  });
  if (!ticket) notFound();

  return (
    <>
      <PageHeader
        title={`${ticket.number} • ${ticket.subject}`}
        description={`${ticket.workspace.name} • ${ticket.category} • opened ${fmtDateTime(ticket.createdAt)} by ${ticket.contactName}${ticket.contactPhone ? ` (${ticket.contactPhone})` : ""}`}
        action={
          <div className="flex items-center gap-gutter-md">
            <StatusBadge value={ticket.priority} />
            <StatusBadge value={ticket.status} />
            <Link href="/adminpanel/tickets" className="font-label text-label-lg text-primary hover:underline">
              ← All tickets
            </Link>
          </div>
        }
      />

      <div className="grid gap-gutter-lg xl:grid-cols-[1fr_340px]">
        <Panel title="Conversation">
          <ol className="flex flex-col gap-gutter-md p-gutter-lg">
            {ticket.messages.map((m) => (
              <li
                key={m.id}
                className={`max-w-[640px] rounded-lg border px-gutter-md py-3 ${
                  m.fromSupport ? "ml-auto border-emerald/30 bg-soft-mint/50" : "border-outline-variant bg-surface"
                }`}
              >
                <p className="font-label text-label-md text-on-surface-variant">
                  {m.authorName} • {fmtDateTime(m.createdAt)}
                </p>
                <p className="mt-1 whitespace-pre-wrap font-body text-body-md text-on-surface">{m.body}</p>
              </li>
            ))}
            {ticket.messages.length === 0 ? <li className="font-body text-body-md text-on-surface-variant">No messages yet.</li> : null}
          </ol>

          <form action={replyToTicket} className="flex flex-col gap-gutter-sm border-t border-outline-variant p-gutter-lg">
            <input type="hidden" name="ticketId" value={ticket.id} />
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface-variant">Reply as Swwasth OS Support</span>
              <textarea name="body" rows={4} maxLength={2000} placeholder="Write the reply. Leave empty to only change the status." className={`${inputClass} h-auto py-2`} />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
              <label className="flex items-center gap-2">
                <span className="font-label text-label-md text-on-surface-variant">Set status to</span>
                <select name="status" defaultValue={ticket.status} className={inputClass}>
                  {STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <button className={buttonClass} type="submit">
                Send reply
              </button>
            </div>
          </form>
        </Panel>

        <div className="flex flex-col gap-gutter-lg">
          <Panel title="Clinic">
            <div className="flex flex-col gap-1 p-gutter-lg font-body text-body-md text-on-surface">
              <Link href={`/adminpanel/workspaces/${ticket.workspace.id}`} className="font-label text-label-lg text-primary hover:underline">
                {ticket.workspace.name}
              </Link>
              <p className="text-on-surface-variant">{ticket.workspace.contactEmail ?? "No contact email"}</p>
            </div>
          </Panel>

          <Panel title="Change status">
            <form action={setTicketStatus} className="flex flex-col gap-gutter-sm p-gutter-lg">
              <input type="hidden" name="ticketId" value={ticket.id} />
              <select name="status" defaultValue={ticket.status} aria-label="Ticket status" className={inputClass}>
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              <button className={buttonClass} type="submit">
                Update status
              </button>
            </form>
          </Panel>
        </div>
      </div>
    </>
  );
}
