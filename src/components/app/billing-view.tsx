"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Card, CardHeader, Icon, PageHeader, StatCard } from "@/components/app/ui";
import { useCurrentOutlet } from "@/components/app/outlet-switcher";
import { Pagination, usePagination } from "@/components/app/pagination";
import { Skeleton } from "@/components/app/skeleton";
import NewInvoiceDialog from "@/components/app/billing/new-invoice-dialog";
import { formatMoney } from "@/lib/money";
import { useApi } from "@/lib/use-api";
import { INVOICE_STATUS_LABEL, PAYMENT_METHODS, type InvoicesResponse, type InvoiceStatusKey } from "@/lib/invoice-form";
import { useCurrency, useDateFormatter } from "./workspace-context";

const statusTone: Record<InvoiceStatusKey, "success" | "warning" | "error" | "neutral"> = {
  DRAFT: "neutral",
  ISSUED: "error",
  PARTIALLY_PAID: "warning",
  PAID: "success",
  VOID: "neutral",
};

const methodLabel = (value: string | null) => PAYMENT_METHODS.find((m) => m.value === value)?.label ?? null;

export default function BillingView() {
  const currency = useCurrency();
  const fmtDate = useDateFormatter();
  const money = (n: number) => formatMoney(n, currency);
  const outlet = useCurrentOutlet();
  const [creating, setCreating] = useState(false);

  // This location's invoices and totals, from the database. Saving an invoice refreshes this list.
  const { data, error, reload } = useApi<InvoicesResponse>(`/api/invoices?outletId=${encodeURIComponent(outlet.id)}`, 15_000);
  const rows = data?.invoices ?? [];
  const summary = data?.summary ?? null;
  const paged = usePagination(rows, 10);

  return (
    <>
      <PageHeader
        eyebrow="Billing"
        title="Invoices and payments"
        description="Create bills after the consultation, record payments, and track what is still due."
        actions={
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover"
          >
            <Icon name="add" className="text-title-md" />
            New invoice
          </button>
        }
      />

      {error && !data && (
        <p role="alert" className="rounded-md border border-outline-variant bg-surface p-gutter-md font-body text-body-md text-on-surface">
          {error}
        </p>
      )}

      {summary ? (
        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
          <StatCard label="Billed" value={money(summary.billed)} hint={`${summary.invoices} invoices at ${outlet.branch}`} icon="receipt_long" />
          <StatCard label="Collected" value={money(summary.collected)} hint="Cash, card and UPI" icon="payments" tone="success" />
          <StatCard label="Outstanding" value={money(summary.outstanding)} hint="Follow up on due bills" icon="pending_actions" tone="warning" />
        </div>
      ) : (
        !error && <Skeleton className="h-28 w-full" />
      )}

      <Card>
        <CardHeader title={`Invoices · ${outlet.name}, ${outlet.branch}`} />
        {!data && !error ? (
          <div className="flex flex-col gap-3 p-gutter-lg">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-3/4" />
          </div>
        ) : rows.length === 0 ? (
          <p className="px-gutter-lg py-gutter-lg font-body text-body-md text-on-surface-variant">
            No invoices at {outlet.branch} yet. Create one after a consultation.
          </p>
        ) : (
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
                {paged.pageItems.map((inv) => (
                  <tr key={inv.id} className="hover:bg-surface-container-low">
                    <td className="whitespace-nowrap px-gutter-lg py-gutter-md font-label text-label-lg">{inv.number}</td>
                    <td className="px-gutter-lg py-gutter-md">
                      <Link href={`/patients/${inv.patientId}`} className="hover:text-primary">
                        {inv.patientName}
                      </Link>
                      <span className="block font-mono text-mono-md text-on-surface-variant">{inv.patientMrn}</span>
                    </td>
                    <td className="whitespace-nowrap px-gutter-lg py-gutter-md tabular-nums text-on-surface-variant">{fmtDate(new Date(inv.issuedAt))}</td>
                    <td className="px-gutter-lg py-gutter-md text-right tabular-nums">{money(inv.total)}</td>
                    <td className="px-gutter-lg py-gutter-md text-right tabular-nums">{money(inv.paid)}</td>
                    <td className="px-gutter-lg py-gutter-md">
                      <div className="flex items-center gap-2">
                        <Badge tone={statusTone[inv.status]}>{INVOICE_STATUS_LABEL[inv.status]}</Badge>
                        {methodLabel(inv.method) && <span className="text-label-md text-on-surface-variant">{methodLabel(inv.method)}</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > 0 && <Pagination p={paged} noun="invoices" />}
      </Card>

      {creating && (
        <NewInvoiceDialog
          outletId={outlet.id}
          outletLabel={`${outlet.name}, ${outlet.branch}`}
          currency={currency}
          onClose={() => setCreating(false)}
          onDone={() => {
            setCreating(false);
            void reload();
          }}
        />
      )}
    </>
  );
}
