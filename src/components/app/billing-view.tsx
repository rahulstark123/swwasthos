"use client";

import Link from "next/link";
import { Badge, Card, CardHeader, Icon, PageHeader, StatCard } from "@/components/app/ui";
import { useCurrentOutlet } from "@/components/app/outlet-switcher";
import { Pagination, usePagination } from "@/components/app/pagination";
import { formatINR, invoices, invoiceTotal, patientName } from "@/lib/mock-data";

const statusBadge = {
  paid: { tone: "success", label: "Paid" },
  partial: { tone: "warning", label: "Partial" },
  due: { tone: "error", label: "Due" },
} as const;

export default function BillingView() {
  const outlet = useCurrentOutlet();
  const outletInvoices = invoices.filter((i) => i.outletId === outlet.id);
  const billed = outletInvoices.reduce((s, i) => s + invoiceTotal(i), 0);
  const collected = outletInvoices.reduce((s, i) => s + i.paid, 0);
  const outstanding = billed - collected;
  const paged = usePagination(outletInvoices, 10);

  return (
    <>
      <PageHeader
        eyebrow="Billing"
        title="Invoices and payments"
        description="Create bills after the consultation, record payments, and track what is still due."
        actions={
          <button type="button" className="inline-flex items-center gap-2 rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
            <Icon name="add" className="text-title-md" />
            New invoice
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
        <StatCard label="Billed" value={formatINR(billed)} hint={`${outletInvoices.length} invoices at ${outlet.branch}`} icon="receipt_long" />
        <StatCard label="Collected" value={formatINR(collected)} hint="Cash, card and UPI" icon="payments" tone="success" />
        <StatCard label="Outstanding" value={formatINR(outstanding)} hint="Follow up on due bills" icon="pending_actions" tone="warning" />
      </div>

      <Card>
        <CardHeader title={`Invoices · ${outlet.name}, ${outlet.branch}`} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <caption className="sr-only">Invoices with patient, amount, paid and status</caption>
            <thead className="bg-background font-label text-label-md text-on-surface-variant">
              <tr>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-semibold">Invoice</th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-semibold">Patient</th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-semibold">Date</th>
                <th scope="col" className="px-gutter-lg py-gutter-sm text-right font-semibold">Amount</th>
                <th scope="col" className="px-gutter-lg py-gutter-sm text-right font-semibold">Paid</th>
                <th scope="col" className="px-gutter-lg py-gutter-sm font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant font-body text-body-md text-on-surface">
              {paged.pageItems.map((inv) => {
                const s = statusBadge[inv.status];
                return (
                  <tr key={inv.id} className="hover:bg-surface-container-low">
                    <td className="whitespace-nowrap px-gutter-lg py-gutter-md font-label text-label-lg">{inv.id}</td>
                    <td className="px-gutter-lg py-gutter-md">
                      <Link href={`/patients/${inv.patientId}`} className="hover:text-primary">{patientName(inv.patientId)}</Link>
                    </td>
                    <td className="whitespace-nowrap px-gutter-lg py-gutter-md tabular-nums text-on-surface-variant">{inv.date}</td>
                    <td className="px-gutter-lg py-gutter-md text-right tabular-nums">{formatINR(invoiceTotal(inv))}</td>
                    <td className="px-gutter-lg py-gutter-md text-right tabular-nums">{formatINR(inv.paid)}</td>
                    <td className="px-gutter-lg py-gutter-md">
                      <div className="flex items-center gap-2">
                        <Badge tone={s.tone}>{s.label}</Badge>
                        {inv.method && <span className="text-label-md text-on-surface-variant">{inv.method}</span>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pagination p={paged} noun="invoices" />
      </Card>
    </>
  );
}
