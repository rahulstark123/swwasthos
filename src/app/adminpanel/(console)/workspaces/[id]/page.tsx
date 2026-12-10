import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatCount } from "@/lib/plans";
import { setSubscription } from "../../../actions";
import { PLAN_LABEL, PageHeader, Panel, StatusBadge, fmtDate, fmtDateTime, inputClass, buttonClass, money, tdClass, thClass } from "../../admin-ui";

export default async function ClinicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const workspaceId = Number(id);
  if (!Number.isInteger(workspaceId) || workspaceId < 1) notFound();

  const clinic = await db.workspace.findUnique({
    where: { id: workspaceId },
    select: {
      id: true,
      name: true,
      contactEmail: true,
      contactPhone: true,
      facilityType: true,
      timeZone: true,
      currency: true,
      createdAt: true,
      bookingSlug: true,
      subscription: { select: { plan: true, cycle: true, status: true, currentPeriodEnd: true, cancelAtPeriodEnd: true } },
      memberships: {
        orderBy: { createdAt: "asc" },
        select: { role: true, status: true, profile: { select: { fullName: true, email: true } } },
      },
      billingTransactions: {
        orderBy: { createdAt: "desc" },
        take: 15,
        select: { id: true, plan: true, cycle: true, amountPaise: true, currency: true, status: true, paidAt: true, createdAt: true },
      },
      supportTickets: {
        orderBy: { updatedAt: "desc" },
        take: 10,
        select: { id: true, number: true, subject: true, status: true, updatedAt: true },
      },
      _count: { select: { patients: true, appointments: true } },
    },
  });
  if (!clinic) notFound();

  const sub = clinic.subscription;

  return (
    <>
      <PageHeader
        title={clinic.name}
        description={`Clinic #${clinic.id} • joined ${fmtDate(clinic.createdAt)} • ${formatCount(clinic._count.patients)} patients • ${formatCount(clinic._count.appointments)} appointments`}
        action={
          <Link href="/adminpanel/workspaces" className="font-label text-label-lg text-primary hover:underline">
            ← All clinics
          </Link>
        }
      />

      <div className="grid gap-gutter-lg xl:grid-cols-[1fr_1fr]">
        <Panel title="Subscription">
          <div className="flex flex-col gap-gutter-md p-gutter-lg">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="font-headline text-title-md text-on-surface">{sub ? PLAN_LABEL[sub.plan] : "No subscription"}</span>
              {sub ? <StatusBadge value={sub.status} /> : null}
              {sub?.cancelAtPeriodEnd ? <span className="font-label text-label-md text-warning">Cancels at period end</span> : null}
            </div>
            {sub ? (
              <p className="font-body text-body-md text-on-surface-variant">
                {sub.cycle === "ANNUAL" ? "Billed yearly" : "Billed monthly"} • current period ends {fmtDate(sub.currentPeriodEnd)}
              </p>
            ) : null}

            <form action={setSubscription} className="mt-gutter-sm grid gap-gutter-md border-t border-outline-variant pt-gutter-lg sm:grid-cols-2">
              <input type="hidden" name="workspaceId" value={clinic.id} />
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface-variant">Plan</span>
                <select name="plan" defaultValue={sub?.plan ?? "BASIC"} className={inputClass}>
                  <option value="BASIC">Basic (up or down)</option>
                  <option value="GROWTH">Growth</option>
                  <option value="MAX_PRO">Max Pro</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface-variant">Status</span>
                <select name="status" defaultValue={sub?.status ?? "ACTIVE"} className={inputClass}>
                  <option value="ACTIVE">Active</option>
                  <option value="TRIALING">Trialing</option>
                  <option value="PAST_DUE">Past due</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface-variant">Billing cycle</span>
                <select name="cycle" defaultValue={sub?.cycle ?? "MONTHLY"} className={inputClass}>
                  <option value="MONTHLY">Monthly</option>
                  <option value="ANNUAL">Yearly</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface-variant">Period ends</span>
                <input type="date" name="periodEnd" required defaultValue={sub ? sub.currentPeriodEnd.toISOString().slice(0, 10) : undefined} className={inputClass} />
              </label>
              <div className="sm:col-span-2 flex items-center justify-between gap-gutter-md">
                <p className="font-body text-body-sm text-on-surface-variant">Changing the plan applies right away. Payment is not taken here.</p>
                <button className={buttonClass} type="submit">
                  Save subscription
                </button>
              </div>
            </form>
          </div>
        </Panel>

        <Panel title="Clinic details">
          <dl className="grid grid-cols-2 gap-x-gutter-lg gap-y-gutter-md p-gutter-lg">
            <div>
              <dt className="font-label text-label-md text-on-surface-variant">Contact email</dt>
              <dd className="font-body text-body-md text-on-surface">{clinic.contactEmail ?? "—"}</dd>
            </div>
            <div>
              <dt className="font-label text-label-md text-on-surface-variant">Contact phone</dt>
              <dd className="font-body text-body-md text-on-surface">{clinic.contactPhone ?? "—"}</dd>
            </div>
            <div>
              <dt className="font-label text-label-md text-on-surface-variant">Facility type</dt>
              <dd className="font-body text-body-md text-on-surface">{clinic.facilityType ?? "—"}</dd>
            </div>
            <div>
              <dt className="font-label text-label-md text-on-surface-variant">Time zone • currency</dt>
              <dd className="font-body text-body-md text-on-surface">
                {clinic.timeZone} • {clinic.currency}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-md text-on-surface-variant">Booking page</dt>
              <dd className="font-body text-body-md text-on-surface">{clinic.bookingSlug ? `/book/${clinic.bookingSlug}` : "Not set up"}</dd>
            </div>
          </dl>
        </Panel>

        <Panel title={`Team (${clinic.memberships.length})`}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead className="border-b border-outline-variant bg-surface-container-low">
                <tr>
                  <th className={thClass}>Name</th>
                  <th className={thClass}>Role</th>
                  <th className={thClass}>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {clinic.memberships.map((m) => (
                  <tr key={`${m.profile.email}-${m.role}`}>
                    <td className={tdClass}>
                      {m.profile.fullName}
                      <p className="font-body text-body-sm text-on-surface-variant">{m.profile.email}</p>
                    </td>
                    <td className={tdClass}>{m.role.replace(/_/g, " ").toLowerCase()}</td>
                    <td className={tdClass}>{m.status.toLowerCase()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Recent support tickets">
          <ul className="divide-y divide-outline-variant">
            {clinic.supportTickets.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-gutter-md px-gutter-lg py-3">
                <Link href={`/adminpanel/tickets/${t.id}`} className="min-w-0 font-body text-body-md text-primary hover:underline">
                  <span className="font-mono text-mono-md">{t.number}</span> • {t.subject}
                </Link>
                <StatusBadge value={t.status} />
              </li>
            ))}
            {clinic.supportTickets.length === 0 ? <li className="px-gutter-lg py-6 font-body text-body-md text-on-surface-variant">No tickets.</li> : null}
          </ul>
        </Panel>

        <Panel title="Payments" className="xl:col-span-2">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse">
              <thead className="border-b border-outline-variant bg-surface-container-low">
                <tr>
                  <th className={thClass}>Created</th>
                  <th className={thClass}>Plan</th>
                  <th className={thClass}>Cycle</th>
                  <th className={`${thClass} text-right`}>Amount</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>Paid on</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {clinic.billingTransactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className={tdClass}>{fmtDateTime(tx.createdAt)}</td>
                    <td className={tdClass}>{PLAN_LABEL[tx.plan]}</td>
                    <td className={tdClass}>{tx.cycle === "ANNUAL" ? "Yearly" : "Monthly"}</td>
                    <td className={`${tdClass} text-right tabular-nums`}>{money(tx.amountPaise / 100)}</td>
                    <td className={tdClass}>{tx.status.toLowerCase().replace(/_/g, " ")}</td>
                    <td className={tdClass}>{fmtDate(tx.paidAt)}</td>
                  </tr>
                ))}
                {clinic.billingTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-gutter-md py-8 text-center font-body text-body-md text-on-surface-variant">
                      No payments yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </>
  );
}
