import { Badge, Card, Icon } from "@/components/app/ui";
import { currentUser } from "@/lib/auth/session";
import { portalFor } from "@/lib/portal-data";
import { formatMoney } from "@/lib/money";
import { formatClinicDate } from "@/lib/date-format";

export const metadata = { title: "Bills | Patient portal" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default async function PortalBillsPage() {
  const user = await currentUser();
  const view = user ? await portalFor(user.id) : null;
  if (!view) return null;
  const money = (n: number) => formatMoney(n, view.patient.currency);
  const fmt = (iso: string) => formatClinicDate(iso, view.patient.dateFormat);

  const bills = view.invoices;
  const due = bills.reduce((s, b) => s + Math.max(0, b.total - b.paid), 0);
  const paid = bills.reduce((s, b) => s + b.paid, 0);

  return (
    <>
      <div>
        <h1 className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">Bills</h1>
        <p className="font-body text-body-md text-on-surface-variant">Your invoices from {view.patient.clinicName}.</p>
      </div>

      <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
        <div className={`card-shadow flex flex-col gap-gutter-sm rounded-lg border p-gutter-lg ${due > 0 ? "border-warning/40 bg-warning-container/40" : "border-outline-variant bg-surface"}`}>
          <p className="font-label text-label-md text-on-surface-variant">Amount due</p>
          <p className="font-headline text-headline-md tabular-nums text-on-surface">{money(due)}</p>
          {due > 0 ? (
            <>
              <button
                type="button"
                disabled
                title="Online payment is not available yet"
                className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary disabled:opacity-50"
              >
                <Icon name="payments" className="text-title-md" />
                Pay online
              </button>
              <p className="font-body text-body-sm text-on-surface-variant">Online payment is coming soon. You can pay at the clinic front desk.</p>
            </>
          ) : (
            <p className="font-body text-body-sm text-on-surface-variant">You&apos;re all paid up.</p>
          )}
        </div>
        <div className="card-shadow flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface p-gutter-lg">
          <p className="font-label text-label-md text-on-surface-variant">Paid so far</p>
          <p className="font-headline text-headline-md tabular-nums text-on-surface">{money(paid)}</p>
          <p className="font-body text-body-sm text-on-surface-variant">Across {bills.length} bills</p>
        </div>
      </div>

      {bills.length === 0 ? (
        <Card className="p-gutter-xl">
          <p className="font-body text-body-md text-on-surface-variant">You don&apos;t have any bills yet.</p>
        </Card>
      ) : (
        <ul className="flex flex-col gap-gutter-md">
          {bills.map((b) => {
            const status = b.paid >= b.total ? { tone: "success" as const, label: "Paid" } : b.paid > 0 ? { tone: "warning" as const, label: "Part paid" } : { tone: "error" as const, label: "Not paid" };
            return (
              <li key={b.id}>
                <Card>
                  <div className="flex flex-col gap-gutter-sm border-b border-outline-variant px-gutter-lg py-gutter-md sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-title text-title-md text-on-surface">{fmt(b.date)}</p>
                      <p className="font-mono text-mono-md text-on-surface-variant">{b.number}</p>
                    </div>
                    <div className="flex items-center gap-gutter-sm">
                      <Badge tone={status.tone}>{status.label}</Badge>
                      <button
                        type="button"
                        disabled
                        title="Receipts are not available yet"
                        className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-gutter-md py-1.5 font-label text-label-lg text-on-surface disabled:opacity-50"
                      >
                        <Icon name="download" className="text-title-md" />
                        Receipt
                      </button>
                    </div>
                  </div>
                  <dl className="flex flex-col gap-1 px-gutter-lg py-gutter-md font-body text-body-md text-on-surface">
                    {b.items.map((it, n) => (
                      <div key={`${it.label}-${n}`} className="flex justify-between gap-gutter-md">
                        <dt>{it.label}</dt>
                        <dd className="tabular-nums">{money(it.amount)}</dd>
                      </div>
                    ))}
                    <div className="mt-1 flex justify-between gap-gutter-md border-t border-outline-variant pt-1 font-label text-label-lg">
                      <dt>Total</dt>
                      <dd className="tabular-nums">{money(b.total)}</dd>
                    </div>
                    <div className="flex justify-between gap-gutter-md text-on-surface-variant">
                      <dt>Paid{b.method ? ` (${b.method})` : ""}</dt>
                      <dd className="tabular-nums">{money(b.paid)}</dd>
                    </div>
                    {b.total - b.paid > 0 && (
                      <div className="flex justify-between gap-gutter-md font-label text-label-lg text-on-surface">
                        <dt>Still to pay</dt>
                        <dd className="tabular-nums">{money(b.total - b.paid)}</dd>
                      </div>
                    )}
                  </dl>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
