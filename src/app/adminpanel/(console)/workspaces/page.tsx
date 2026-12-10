import Link from "next/link";
import { db } from "@/lib/db";
import { formatCount } from "@/lib/plans";
import { PLAN_LABEL, PageHeader, Panel, StatusBadge, fmtDate, inputClass, buttonClass, tdClass, thClass } from "../admin-ui";

export default async function WorkspacesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const term = q.trim().slice(0, 100);

  const clinics = await db.workspace.findMany({
    where: term
      ? {
          OR: [
            { name: { contains: term, mode: "insensitive" } },
            { contactEmail: { contains: term, mode: "insensitive" } },
            ...(Number.isInteger(Number(term)) && term !== "" ? [{ id: Number(term) }] : []),
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      name: true,
      contactEmail: true,
      createdAt: true,
      subscription: { select: { plan: true, status: true, currentPeriodEnd: true } },
      _count: { select: { patients: true, memberships: true, supportTickets: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Clinics"
        description={`${formatCount(clinics.length)} shown${term ? ` for “${term}”` : ""}. Newest first, up to 200.`}
        action={
          <form className="flex items-center gap-2" action="/adminpanel/workspaces">
            <input name="q" defaultValue={term} placeholder="Search name, email or ID" className={`${inputClass} w-64`} />
            <button className={buttonClass} type="submit">
              Search
            </button>
          </form>
        }
      />

      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse">
            <thead className="border-b border-outline-variant bg-surface-container-low">
              <tr>
                <th className={thClass}>Clinic</th>
                <th className={thClass}>Plan</th>
                <th className={thClass}>Status</th>
                <th className={`${thClass} text-right`}>Patients</th>
                <th className={`${thClass} text-right`}>Staff</th>
                <th className={`${thClass} text-right`}>Tickets</th>
                <th className={thClass}>Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {clinics.map((c) => (
                <tr key={c.id} className="transition hover:bg-surface-container-low">
                  <td className={tdClass}>
                    <Link href={`/adminpanel/workspaces/${c.id}`} className="font-label text-label-lg text-primary hover:underline">
                      {c.name}
                    </Link>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      #{c.id}
                      {c.contactEmail ? ` • ${c.contactEmail}` : ""}
                    </p>
                  </td>
                  <td className={tdClass}>{c.subscription ? PLAN_LABEL[c.subscription.plan] : <span className="text-on-surface-variant">No plan</span>}</td>
                  <td className={tdClass}>{c.subscription ? <StatusBadge value={c.subscription.status} /> : <span className="text-on-surface-variant">—</span>}</td>
                  <td className={`${tdClass} text-right tabular-nums`}>{formatCount(c._count.patients)}</td>
                  <td className={`${tdClass} text-right tabular-nums`}>{formatCount(c._count.memberships)}</td>
                  <td className={`${tdClass} text-right tabular-nums`}>{formatCount(c._count.supportTickets)}</td>
                  <td className={tdClass}>{fmtDate(c.createdAt)}</td>
                </tr>
              ))}
              {clinics.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-gutter-md py-10 text-center font-body text-body-md text-on-surface-variant">
                    No clinics match.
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
