import Link from "next/link";
import { db } from "@/lib/db";
import { formatCount } from "@/lib/plans";
import { PageHeader, Panel, StatusBadge, fmtDateTime, inputClass, buttonClass, tdClass, thClass } from "../admin-ui";

const FILTERS = [
  { value: "open", label: "Not resolved" },
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "WAITING_FOR_YOU", label: "Waiting for clinic" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "all", label: "All" },
];

export default async function TicketsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status = "open" } = await searchParams;
  const where =
    status === "all"
      ? {}
      : status === "open"
        ? { status: { not: "RESOLVED" as const } }
        : { status: status as "OPEN" | "IN_PROGRESS" | "WAITING_FOR_YOU" | "RESOLVED" };

  const tickets = await db.supportTicket.findMany({
    where,
    orderBy: [{ priority: "desc" }, { updatedAt: "desc" }],
    take: 200,
    select: {
      id: true,
      number: true,
      subject: true,
      category: true,
      priority: true,
      status: true,
      contactName: true,
      updatedAt: true,
      workspace: { select: { id: true, name: true } },
      _count: { select: { messages: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Support tickets"
        description={`${formatCount(tickets.length)} shown. Urgent first, then most recently updated.`}
        action={
          <form className="flex items-center gap-2" action="/adminpanel/tickets">
            <select name="status" defaultValue={status} className={inputClass}>
              {FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
            <button className={buttonClass} type="submit">
              Filter
            </button>
          </form>
        }
      />

      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse">
            <thead className="border-b border-outline-variant bg-surface-container-low">
              <tr>
                <th className={thClass}>Ticket</th>
                <th className={thClass}>Clinic</th>
                <th className={thClass}>Priority</th>
                <th className={thClass}>Status</th>
                <th className={`${thClass} text-right`}>Messages</th>
                <th className={thClass}>Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {tickets.map((t) => (
                <tr key={t.id} className="hover:bg-surface-container-low">
                  <td className={tdClass}>
                    <Link href={`/adminpanel/tickets/${t.id}`} className="font-label text-label-lg text-primary hover:underline">
                      <span className="font-mono text-mono-md">{t.number}</span> {t.subject}
                    </Link>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {t.category} • {t.contactName}
                    </p>
                  </td>
                  <td className={tdClass}>{t.workspace.name}</td>
                  <td className={tdClass}>
                    <StatusBadge value={t.priority} />
                  </td>
                  <td className={tdClass}>
                    <StatusBadge value={t.status} />
                  </td>
                  <td className={`${tdClass} text-right tabular-nums`}>{t._count.messages}</td>
                  <td className={tdClass}>{fmtDateTime(t.updatedAt)}</td>
                </tr>
              ))}
              {tickets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-gutter-md py-10 text-center font-body text-body-md text-on-surface-variant">
                    No tickets here.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
