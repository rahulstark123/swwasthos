"use client";

import Link from "next/link";
import { Greeting } from "@/components/app/clock-timezone";
import { useApi } from "@/lib/use-api";
import { Avatar, Badge, Card, CardHeader, Icon, PageHeader, StatCard } from "@/components/app/ui";
import { useCurrentOutlet } from "@/components/app/outlet-switcher";
import { useWorkspace } from "@/components/app/workspace-context";
import { formatMoney } from "@/lib/money";
import { useCurrency, useDateFormatter } from "./workspace-context";
import type { DashboardData } from "@/lib/dashboard-data";

const invoiceTone = { ISSUED: "error", PARTIALLY_PAID: "warning", PAID: "success", DRAFT: "neutral", VOID: "neutral" } as const;
const invoiceLabel: Record<string, string> = { ISSUED: "Unpaid", PARTIALLY_PAID: "Partly paid", PAID: "Paid", DRAFT: "Draft", VOID: "Void" };

/** Today's numbers for the selected outlet, all from the database. */
export default function DashboardView() {
  const currency = useCurrency();
  const fmtDate = useDateFormatter();
  const money = (n: number) => formatMoney(n, currency);
  const outlet = useCurrentOutlet();
  const { load } = useWorkspace();
  // Cached: coming back to the dashboard shows the last numbers at once and refreshes them in the background.
  const { data, error } = useApi<DashboardData>(`/api/dashboard?outletId=${encodeURIComponent(outlet.id)}`, 15_000);

  const stats = data?.stats;

  return (
    <>
      <PageHeader
        eyebrow="Today"
        title={<Greeting name={load.status === "ready" ? load.data.profile.name : "there"} />}
        description={
          stats
            ? `${outlet.branch}: ${stats.waiting} waiting, ${stats.inConsultation} in consultation, ${stats.seenToday} seen today.`
            : `${outlet.branch}: loading today's numbers.`
        }
        actions={
          <Link href="/queue" className="inline-flex items-center gap-2 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
            <Icon name="confirmation_number" className="text-title-md" />
            Open live queue
          </Link>
        }
      />

      {error && (
        <p role="alert" className="rounded-sm bg-error-container px-gutter-md py-2 font-body text-body-sm text-on-error-container">
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-gutter-md lg:grid-cols-4">
        <StatCard label="Appointments today" value={stats ? String(stats.appointmentsToday) : "–"} hint="Booked for today, not cancelled" icon="event_available" />
        <StatCard
          label="Patients waiting"
          value={stats ? String(stats.waiting) : "–"}
          hint={stats ? `${stats.inConsultation} in consultation` : "Loading"}
          icon="hourglass_top"
          tone="warning"
        />
        <StatCard label="Collected today" value={stats ? money(stats.collectedToday) : "–"} hint="Payments received today" icon="payments" tone="success" />
        <StatCard
          label="Outstanding"
          value={stats ? money(stats.outstanding) : "–"}
          hint={stats ? `${stats.unpaidInvoices} unpaid invoice${stats.unpaidInvoices === 1 ? "" : "s"}` : "Loading"}
          icon="receipt_long"
        />
      </div>

      {data && data.attention.length > 0 && (
        <Card>
          <CardHeader title="Needs your attention" />
          {/* One item per row, full width, so a short list does not leave half of the card empty. */}
          <ul className="divide-y divide-outline-variant">
            {data.attention.map((a) => (
              <li key={a.id}>
                <Link href={a.href} className="flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md transition-colors duration-state-change hover:bg-surface-container-low">
                  <span className="font-body text-body-md text-on-surface">{a.label}</span>
                  <Badge tone="warning">{a.count}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Live queue" action={<Link href="/queue" className="font-label text-label-lg text-primary underline underline-offset-4">View board</Link>} />
          {data && data.liveQueue.length === 0 && (
            <p className="px-gutter-lg py-gutter-xl text-center font-body text-body-md text-on-surface-variant">No one waiting or in consultation at {outlet.branch} today.</p>
          )}
          <ul className="divide-y divide-outline-variant">
            {data?.liveQueue.map((q) => (
              <li key={q.id} className="flex items-center gap-gutter-md px-gutter-lg py-gutter-md">
                <span className="w-14 shrink-0 font-mono text-mono-md font-bold text-primary">{q.token}</span>
                <Avatar name={q.patientName} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-label text-label-lg text-on-surface">{q.patientName}</p>
                  <p className="truncate font-body text-body-sm text-on-surface-variant">{[q.reason, q.doctorName].filter(Boolean).join(" · ") || "No reason or doctor yet"}</p>
                </div>
                <Badge tone={q.status === "in-room" ? "info" : "warning"}>{q.status === "in-room" ? "In consultation" : "Waiting"}</Badge>
              </li>
            ))}
          </ul>
        </Card>

        <div className="flex flex-col gap-gutter-lg">
          <Card>
            <CardHeader title="Follow-ups" />
            {data && data.followUps.length === 0 && <p className="px-gutter-lg py-gutter-md font-body text-body-sm text-on-surface-variant">No follow-ups due in the next two weeks.</p>}
            <ul className="divide-y divide-outline-variant">
              {data?.followUps.map((f) => (
                <li key={f.patientId} className="flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md">
                  <div className="min-w-0">
                    <Link href={`/patients/${f.patientId}`} className="block truncate font-label text-label-lg text-on-surface hover:text-primary">
                      {f.patientName}
                    </Link>
                    <p className="font-body text-body-sm text-on-surface-variant">Due {fmtDate(f.dueOn)}</p>
                  </div>
                  {f.overdue ? <Badge tone="error">Overdue</Badge> : <Icon name="chevron_right" className="text-title-md text-on-surface-variant" />}
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Recent invoices" action={<Link href="/billing" className="font-label text-label-lg text-primary underline underline-offset-4">All</Link>} />
            {data && data.recentInvoices.length === 0 && <p className="px-gutter-lg py-gutter-md font-body text-body-sm text-on-surface-variant">No invoices yet.</p>}
            <ul className="divide-y divide-outline-variant">
              {data?.recentInvoices.map((inv) => (
                <li key={inv.id} className="flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md">
                  <div className="min-w-0">
                    <p className="font-label text-label-lg text-on-surface">{inv.number}</p>
                    <p className="truncate font-body text-body-sm text-on-surface-variant">{inv.patientName}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-label text-label-lg tabular-nums text-on-surface">{money(inv.totalInr)}</p>
                    <Badge tone={invoiceTone[inv.status as keyof typeof invoiceTone] ?? "neutral"}>{invoiceLabel[inv.status] ?? inv.status}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
