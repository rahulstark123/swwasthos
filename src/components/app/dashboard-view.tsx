"use client";

import Link from "next/link";
import { Greeting } from "@/components/app/clock-timezone";
import { Avatar, Badge, Card, CardHeader, Icon, PageHeader, StatCard } from "@/components/app/ui";
import { useCurrentOutlet } from "@/components/app/outlet-switcher";
import { useWorkspace } from "@/components/app/workspace-context";
import { clinic, formatINR, getDoctor, getPatient, invoices, invoiceTotal, patientName, patients, queue } from "@/lib/mock-data";

const statusTone = { waiting: "warning", "in-room": "info", done: "success" } as const;
const statusLabel = { waiting: "Waiting", "in-room": "In room", done: "Done" } as const;

export default function DashboardView() {
  const outlet = useCurrentOutlet();
  const { load } = useWorkspace();
  const outletQueue = queue.filter((q) => q.outletId === outlet.id);
  const outletInvoices = invoices.filter((i) => i.outletId === outlet.id);
  const todaysInvoices = outletInvoices.filter((i) => i.date === clinic.todayISO);
  const unpaid = outletInvoices.filter((i) => invoiceTotal(i) - i.paid > 0);
  const waiting = outletQueue.filter((q) => q.status === "waiting");
  const done = outletQueue.filter((q) => q.status === "done");
  const active = outletQueue.filter((q) => q.status !== "done");
  const collected = todaysInvoices.reduce((sum, i) => sum + i.paid, 0);
  const outstanding = unpaid.reduce((sum, i) => sum + (invoiceTotal(i) - i.paid), 0);
  const followUps = patients.filter((p) => p.nextFollowUp);

  return (
    <>
      <PageHeader
        eyebrow="Today"
        title={<Greeting name={load.status === "ready" ? load.data.profile.name : "there"} />}
        description={outletQueue.length ? `${outlet.branch}, ${outlet.session}: ${waiting.length} waiting and ${done.length} seen so far.` : `${outlet.branch} has no patients today. ${outlet.session}, ${outlet.hours}.`}
        actions={
          <Link href="/queue" className="inline-flex items-center gap-2 rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
            <Icon name="confirmation_number" className="text-title-md" />
            Open live queue
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-gutter-md lg:grid-cols-4">
        <StatCard label="Appointments today" value={String(outlet.appointmentsToday)} hint={`${outletQueue.length} in today's queue`} icon="event_available" />
        <StatCard label="Patients waiting" value={String(waiting.length)} hint={waiting.length ? "Longest wait 12 min" : "Nobody waiting"} icon="hourglass_top" tone="warning" />
        <StatCard label="Collected today" value={formatINR(collected)} hint={`${todaysInvoices.length} invoice${todaysInvoices.length === 1 ? "" : "s"} today`} icon="payments" tone="success" />
        <StatCard label="Outstanding" value={formatINR(outstanding)} hint={`${unpaid.length} unpaid invoice${unpaid.length === 1 ? "" : "s"}`} icon="receipt_long" />
      </div>

      <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Live queue"
            action={<Link href="/queue" className="font-label text-label-lg text-primary underline underline-offset-4">View board</Link>}
          />
          {active.length === 0 && (
            <p className="px-gutter-lg py-gutter-xl text-center font-body text-body-md text-on-surface-variant">
              No one in the queue at {outlet.branch} right now. Opening hours: {outlet.hours}.
            </p>
          )}
          <ul className="divide-y divide-outline-variant">
            {active.map((q) => {
                const p = getPatient(q.patientId);
                const d = getDoctor(q.doctorId);
                return (
                  <li key={q.id} className="flex items-center gap-gutter-md px-gutter-lg py-gutter-md">
                    <span className="w-14 shrink-0 font-mono text-mono-md font-bold text-primary">{q.token}</span>
                    <Avatar name={patientName(q.patientId)} size="sm" />
                    <div className="min-w-0 flex-1">
                      <Link href={`/patients/${q.patientId}`} className="block truncate font-label text-label-lg text-on-surface hover:text-primary">
                        {patientName(q.patientId)}
                        {p && <span className="font-body text-body-sm font-normal text-on-surface-variant"> · {p.age}{p.sex}</span>}
                      </Link>
                      <p className="truncate font-body text-body-sm text-on-surface-variant">
                        {q.reason} · {d?.name}
                      </p>
                    </div>
                    <Badge tone={statusTone[q.status]}>{statusLabel[q.status]}</Badge>
                  </li>
                );
            })}
          </ul>
        </Card>

        <div className="flex flex-col gap-gutter-lg">
          <Card>
            <CardHeader title="Follow-ups due" />
            <ul className="divide-y divide-outline-variant">
              {followUps.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md">
                  <div className="min-w-0">
                    <Link href={`/patients/${p.id}`} className="block truncate font-label text-label-lg text-on-surface hover:text-primary">
                      {p.name}
                    </Link>
                    <p className="font-body text-body-sm text-on-surface-variant">Due {p.nextFollowUp}</p>
                  </div>
                  <Icon name="chevron_right" className="text-title-md text-on-surface-variant" />
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Recent invoices" action={<Link href="/billing" className="font-label text-label-lg text-primary underline underline-offset-4">All</Link>} />
            <ul className="divide-y divide-outline-variant">
              {outletInvoices.slice(0, 3).map((inv) => (
                <li key={inv.id} className="flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md">
                  <div className="min-w-0">
                    <p className="font-label text-label-lg text-on-surface">{inv.id}</p>
                    <p className="truncate font-body text-body-sm text-on-surface-variant">{patientName(inv.patientId)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-label text-label-lg tabular-nums text-on-surface">{formatINR(invoiceTotal(inv))}</p>
                    <Badge tone={inv.status === "paid" ? "success" : inv.status === "partial" ? "warning" : "error"}>
                      {inv.status === "paid" ? "Paid" : inv.status === "partial" ? "Partial" : "Due"}
                    </Badge>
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
