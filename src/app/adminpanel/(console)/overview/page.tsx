import { platformStats } from "@/lib/admin/analytics";
import { formatCount, formatPrice } from "@/lib/plans";
import { BarList, Kpi, PageHeader, Panel } from "../admin-ui";

export default async function OverviewPage() {
  const s = await platformStats();

  return (
    <>
      <PageHeader title="Overview" description="How the platform is doing right now." />

      <div className="grid grid-cols-2 gap-gutter-md xl:grid-cols-4">
        <Kpi label="Clinics" value={formatCount(s.clinics)} hint={`${formatCount(s.newClinics30)} joined in the last 30 days`} />
        <Kpi label="Monthly recurring revenue" value={formatPrice(s.mrr)} hint={`${formatCount(s.activePaid)} paying clinics`} />
        <Kpi label="Patients on the platform" value={formatCount(s.patients)} />
        <Kpi
          label="Open urgent tickets"
          value={formatCount(s.urgentOpen)}
          hint="Urgent and not yet resolved"
          tone={s.urgentOpen > 0 ? "warn" : "default"}
        />
      </div>

      <div className="mt-gutter-lg grid gap-gutter-lg xl:grid-cols-2">
        <Panel title="Subscriptions by status">
          <BarList
            rows={[
              { label: "Active", value: s.subStatus.ACTIVE ?? 0 },
              { label: "Trialing", value: s.subStatus.TRIALING ?? 0 },
              { label: "Past due", value: s.subStatus.PAST_DUE ?? 0 },
              { label: "Cancelled", value: s.subStatus.CANCELLED ?? 0 },
            ]}
          />
        </Panel>

        <Panel title="Plans (active and trialing)">
          <BarList
            rows={[
              { label: "Basic", value: s.planCounts.BASIC ?? 0 },
              { label: "Growth", value: s.planCounts.GROWTH ?? 0 },
              { label: "Max Pro", value: s.planCounts.MAX_PRO ?? 0 },
              { label: "Custom", value: s.planCounts.CUSTOM ?? 0 },
            ]}
          />
        </Panel>

        <Panel title="Support tickets">
          <BarList
            rows={[
              { label: "Open", value: s.ticketStatus.OPEN ?? 0 },
              { label: "In progress", value: s.ticketStatus.IN_PROGRESS ?? 0 },
              { label: "Waiting for clinic", value: s.ticketStatus.WAITING_FOR_YOU ?? 0 },
              { label: "Resolved", value: s.ticketStatus.RESOLVED ?? 0 },
            ]}
          />
        </Panel>

        <Panel title="Demo requests">
          <div className="grid grid-cols-3 divide-x divide-outline-variant">
            <div className="p-gutter-lg">
              <p className="font-label text-label-md text-on-surface-variant">All time</p>
              <p className="mt-1 font-headline text-title-lg tabular-nums text-on-surface">{formatCount(s.demoTotal)}</p>
            </div>
            <div className="p-gutter-lg">
              <p className="font-label text-label-md text-on-surface-variant">Last 7 days</p>
              <p className="mt-1 font-headline text-title-lg tabular-nums text-on-surface">{formatCount(s.demo7)}</p>
            </div>
            <div className="p-gutter-lg">
              <p className="font-label text-label-md text-on-surface-variant">Not contacted</p>
              <p className="mt-1 font-headline text-title-lg tabular-nums text-warning">{formatCount(s.demoUncontacted)}</p>
            </div>
          </div>
        </Panel>
      </div>
    </>
  );
}
