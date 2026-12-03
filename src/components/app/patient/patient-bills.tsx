"use client";

import Link from "next/link";
import { Badge, Card, CardHeader, Icon } from "@/components/app/ui";
import { useCurrency, useDateFormatter } from "@/components/app/workspace-context";
import { formatMoney } from "@/lib/money";
import { useApi } from "@/lib/use-api";
import { INVOICE_STATUS_LABEL, type InvoicesResponse, type InvoiceStatusKey } from "@/lib/invoice-form";

const statusTone: Record<InvoiceStatusKey, "success" | "warning" | "error" | "neutral"> = {
  DRAFT: "neutral",
  ISSUED: "error",
  PARTIALLY_PAID: "warning",
  PAID: "success",
  VOID: "neutral",
};

/** The patient's invoices, from the same records the billing screen uses. A new invoice shows here as soon as it is saved. */
export default function PatientBills({ patientId }: { patientId: string }) {
  const currency = useCurrency();
  const fmtDate = useDateFormatter();
  const money = (n: number) => formatMoney(n, currency);
  const { data, error } = useApi<InvoicesResponse>(`/api/invoices?patientId=${encodeURIComponent(patientId)}`, 15_000);

  if (error && !data) {
    return (
      <p role="alert" className="rounded-md border border-outline-variant bg-surface p-gutter-md font-body text-body-md text-on-surface">
        {error}
      </p>
    );
  }
  if (!data) {
    return (
      <p role="status" className="font-body text-body-md text-on-surface-variant">
        Loading bills…
      </p>
    );
  }

  const rows = data.invoices;
  const owed = rows.reduce((sum, r) => sum + (r.status === "VOID" ? 0 : r.total - r.paid), 0);

  return (
    <Card>
      <CardHeader title="Bills" />
      <div className="flex flex-col gap-gutter-md p-gutter-lg">
        {rows.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">
            No bills for this patient yet.{" "}
            <Link href="/billing" className="font-label text-label-lg text-primary underline underline-offset-4">
              Create one on the billing page
            </Link>
            .
          </p>
        ) : (
          <>
            <p className="font-body text-body-sm text-on-surface-variant">
              {rows.length} {rows.length === 1 ? "bill" : "bills"}
              {owed > 0 ? ` · ${money(owed)} still due` : " · nothing due"}
            </p>
            <ul className="divide-y divide-outline-variant">
              {rows.map((r) => (
                <li key={r.id} className="flex flex-col gap-1 py-gutter-sm sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-label text-label-lg text-on-surface">
                      {r.number} <span className="font-body text-body-sm font-normal text-on-surface-variant">· {fmtDate(new Date(r.issuedAt))}</span>
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {r.itemCount} {r.itemCount === 1 ? "item" : "items"} · {r.outletName}, {r.outletBranch}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-gutter-sm sm:justify-end">
                    <span className="font-body text-body-md tabular-nums text-on-surface">
                      {money(r.paid)} of {money(r.total)}
                    </span>
                    <Badge tone={statusTone[r.status]}>{INVOICE_STATUS_LABEL[r.status]}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        <Link href="/billing" className="inline-flex w-fit items-center gap-1.5 font-label text-label-lg text-primary underline underline-offset-4">
          <Icon name="receipt_long" className="text-title-md" />
          Open billing
        </Link>
      </div>
    </Card>
  );
}
