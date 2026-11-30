"use client";

import { useEffect, useState } from "react";
import { Badge, Icon } from "../ui";
import { Pagination, usePagination } from "../pagination";
import { Field, input, Notice, Section } from "./settings-ui";
import PlanComparison from "@/components/plans/plan-comparison";
import { formatCount, formatPrice, PLANS, planByKey, type Plan, type PlanKey } from "@/lib/plans";
import type { PlanUsage } from "@/lib/plan-usage";

const RENEWAL = "30 Dec 2026";

const subscriptionInvoices = Array.from({ length: 12 }, (_, i) => {
  const d = new Date(Date.UTC(2026, 10 - i, 30));
  const plan = i < 5 ? planByKey("growth") : planByKey("basic");
  return {
    id: `SUB-${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`,
    date: d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }),
    plan: plan.name,
    amount: plan.monthly,
  };
});

/** Why this clinic is over a plan's limits, if it is. An empty list means the plan fits. */
function overLimits(p: Plan, usage: PlanUsage | null): string[] {
  if (!usage) return [];
  const reasons: string[] = [];
  if (usage.activePatients > p.patientLimit) {
    reasons.push(`${formatCount(usage.activePatients)} active patients (this plan allows ${formatCount(p.patientLimit)})`);
  }
  if (p.locationLimit !== null && usage.activeLocations > p.locationLimit) {
    reasons.push(`${usage.activeLocations} locations (this plan allows ${p.locationLimit})`);
  }
  if (p.staffLimit !== null && usage.activeStaff > p.staffLimit) {
    reasons.push(`${usage.activeStaff} staff logins (this plan allows ${p.staffLimit})`);
  }
  return reasons;
}

function UsageStat({ label, used, limit, failed }: { label: string; used: number | undefined; limit: number | null; failed: boolean }) {
  const ratio = used !== undefined && limit !== null && limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  return (
    <div>
      <p className="font-label text-label-md text-soft-mint">{label}</p>
      {failed ? (
        <p className="font-body text-body-sm text-on-primary">Could not load</p>
      ) : used === undefined ? (
        <span aria-hidden="true" className="mt-1 block h-6 w-20 animate-pulse rounded-sm bg-primary-hover" />
      ) : (
        <p className="font-title text-title-lg tabular-nums text-on-primary">
          {formatCount(used)} <span className="font-body text-body-sm text-soft-mint">/ {limit === null ? "unlimited" : formatCount(limit)}</span>
        </p>
      )}
      {!failed && used !== undefined && limit !== null && (
        <div className="mt-1 h-1.5 w-24 rounded-full bg-primary-hover" aria-hidden="true">
          <div className="h-1.5 rounded-full bg-soft-mint" style={{ width: `${ratio}%` }} />
        </div>
      )}
    </div>
  );
}

export default function PlanSettings() {
  const [current, setCurrent] = useState<PlanKey>("growth");
  const [cycle, setCycle] = useState<"monthly" | "annual">("monthly");
  const [confirm, setConfirm] = useState<PlanKey | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelAt, setCancelAt] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [billing, setBilling] = useState({ email: "accounts@sanjeevani.example", name: "Sanjeevani Healthcare Pvt. Ltd.", taxId: "", address: "12 Park Street" });
  const [usage, setUsage] = useState<PlanUsage | null>(null);
  const [usageFailed, setUsageFailed] = useState(false);
  const paged = usePagination(subscriptionInvoices, 5, [5, 10, 25]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/plan/usage", { cache: "no-store" });
        if (!res.ok) throw new Error("usage");
        const body = (await res.json()) as PlanUsage;
        if (active) setUsage(body);
      } catch {
        if (active) setUsageFailed(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const plan = planByKey(current);
  const price = (p: Plan) => (cycle === "monthly" ? p.monthly : p.annual);
  const target = confirm ? planByKey(confirm) : null;
  const isUpgrade = target ? target.monthly > plan.monthly : false;
  const maxPro = planByKey("max_pro");

  return (
    <>
      {notice && <Notice tone="success">{notice}</Notice>}

      {/* Current plan */}
      <section className="card-shadow flex flex-col gap-gutter-lg rounded-lg bg-primary p-gutter-lg text-on-primary" aria-label="Current plan">
        <div>
          <p className="font-label text-label-sm uppercase tracking-wider text-soft-mint">Current plan</p>
          <p className="font-headline text-headline-md text-on-primary">
            {plan.name} · {formatPrice(price(plan))}
            <span className="font-body text-body-md text-soft-mint">/month{cycle === "annual" ? ", billed yearly" : ""}</span>
          </p>
          <p className="font-body text-body-sm text-soft-mint">{cancelAt ? `Cancels on ${cancelAt}. You keep full access until then.` : `Renews on ${RENEWAL}.`}</p>
          <p className="mt-1 font-body text-body-sm text-soft-mint">Active patients are those registered or seen in the last 12 months.</p>
        </div>
        <div className="grid grid-cols-3 gap-gutter-md border-t border-primary-hover pt-gutter-md">
          <UsageStat label="Active patients" used={usage?.activePatients} limit={plan.patientLimit} failed={usageFailed} />
          <UsageStat label="Locations" used={usage?.activeLocations} limit={plan.locationLimit} failed={usageFailed} />
          <UsageStat label="Staff logins" used={usage?.activeStaff} limit={plan.staffLimit} failed={usageFailed} />
        </div>
      </section>

      {/* Plans */}
      <Section
        title="Change plan"
        description="Prices are proposed and may change before launch."
        action={
          <div role="group" aria-label="Billing cycle" className="inline-flex shrink-0 rounded-full border border-outline-variant bg-surface-container-low p-1">
            {(["monthly", "annual"] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={cycle === c}
                onClick={() => setCycle(c)}
                className={`whitespace-nowrap rounded-full px-gutter-md py-1 font-label text-label-lg ${cycle === c ? "bg-primary text-on-primary" : "text-on-surface-variant hover:text-on-surface"}`}
              >
                {c === "monthly" ? "Monthly" : "Annual · save ~20%"}
              </button>
            ))}
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-gutter-md xl:grid-cols-3">
          {PLANS.map((p) => {
            const isCurrent = p.key === current;
            const blocked = overLimits(p, usage);
            return (
              <article key={p.key} className={`flex flex-col gap-gutter-sm rounded-md border p-gutter-md ${isCurrent ? "border-2 border-primary bg-soft-mint/40" : "border-outline-variant"}`}>
                <div className="flex items-center justify-between">
                  <h3 className="font-title text-title-md text-on-surface">{p.name}</h3>
                  {isCurrent && <Badge tone="info">Current</Badge>}
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">{p.tagline}</p>
                <p className="font-headline text-headline-md tabular-nums text-on-surface">
                  {formatPrice(price(p))}
                  <span className="font-body text-body-sm text-on-surface-variant">/month</span>
                </p>
                <ul className="flex flex-1 flex-col gap-1 font-body text-body-sm text-on-surface">
                  {p.highlights.map((f) => (
                    <li key={f} className="flex items-start gap-1.5">
                      <Icon name="check" className="mt-0.5 text-title-md text-success" />
                      {f}
                    </li>
                  ))}
                </ul>
                {isCurrent ? (
                  <p className="py-2 text-center font-label text-label-lg text-on-surface-variant">Your plan</p>
                ) : (
                  <button
                    type="button"
                    disabled={blocked.length > 0}
                    onClick={() => setConfirm(p.key)}
                    className={`rounded-sm py-2 font-label text-label-lg disabled:opacity-50 ${p.monthly > plan.monthly ? "bg-primary text-on-primary hover:bg-primary-hover" : "border border-outline-variant text-on-surface hover:bg-surface-container-low"}`}
                  >
                    {p.monthly > plan.monthly ? `Upgrade to ${p.name}` : `Switch to ${p.name}`}
                  </button>
                )}
                {blocked.length > 0 && !isCurrent && (
                  <p className="font-body text-body-sm text-on-surface-variant">Your clinic is over this plan&apos;s limits: {blocked.join("; ")}.</p>
                )}
              </article>
            );
          })}
        </div>
        <p className="font-body text-body-sm text-on-surface-variant">
          Above {formatCount(maxPro.patientLimit)} active patients, or a group of hospitals:{" "}
          <span className="font-label text-label-lg text-primary">contact us for a custom plan</span>.
        </p>
      </Section>

      <Section title="Compare plans" description="What each plan includes. Limits count the clinic's current usage.">
        <PlanComparison />
      </Section>

      {/* Payment method */}
      <Section title="Payment method" description="Charged automatically on each renewal.">
        <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-gutter-md">
            <span className="flex h-10 w-14 items-center justify-center rounded-sm border border-outline-variant bg-background">
              <Icon name="credit_card" className="text-title-lg text-on-surface-variant" />
            </span>
            <div>
              <p className="font-label text-label-lg text-on-surface">Card ending 4242</p>
              <p className="font-body text-body-sm text-on-surface-variant">Expires 08/2028 · sample data</p>
            </div>
          </div>
          <button type="button" disabled title="Opens the payment provider's secure page once billing is connected" className="rounded-sm border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface disabled:opacity-50">
            Update payment method
          </button>
        </div>
        <Notice>Card and bank details are entered only on the payment provider&apos;s secure page. Swwasth OS never sees or stores full card numbers.</Notice>
      </Section>

      {/* Billing details */}
      <Section title="Billing details" description="Printed on your subscription invoices." onSave={() => {}}>
        <div className="grid grid-cols-1 gap-gutter-md xl:grid-cols-2">
          <Field label="Billing email" hint="Invoices and payment receipts go here.">
            <input type="email" value={billing.email} onChange={(e) => setBilling({ ...billing, email: e.target.value })} className={input} />
          </Field>
          <Field label="Name on invoice">
            <input value={billing.name} onChange={(e) => setBilling({ ...billing, name: e.target.value })} className={input} />
          </Field>
          <Field label="Tax ID (optional)">
            <input value={billing.taxId} onChange={(e) => setBilling({ ...billing, taxId: e.target.value })} placeholder="Not set" className={input} />
          </Field>
          <Field label="Billing address">
            <input value={billing.address} onChange={(e) => setBilling({ ...billing, address: e.target.value })} className={input} />
          </Field>
        </div>
      </Section>

      {/* Invoices */}
      <section className="card-shadow rounded-lg border border-outline-variant bg-surface" aria-label="Subscription invoices">
        <header className="border-b border-outline-variant px-gutter-lg py-gutter-md">
          <h2 className="font-title text-title-md text-on-surface">Subscription invoices</h2>
          <p className="font-body text-body-sm text-on-surface-variant">Your payments to Swwasth OS.</p>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left">
            <caption className="sr-only">Subscription invoices, newest first</caption>
            <thead className="bg-background font-label text-label-md text-on-surface-variant">
              <tr>
                {["Invoice", "Date", "Plan", "Amount", "Status", ""].map((h, i) => (
                  <th key={i} scope="col" className={`px-gutter-lg py-gutter-sm font-semibold ${h === "Amount" ? "text-right" : ""}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant font-body text-body-md text-on-surface">
              {paged.pageItems.map((inv) => (
                <tr key={inv.id}>
                  <td className="whitespace-nowrap px-gutter-lg py-gutter-sm font-mono text-mono-md">{inv.id}</td>
                  <td className="whitespace-nowrap px-gutter-lg py-gutter-sm">{inv.date}</td>
                  <td className="px-gutter-lg py-gutter-sm">{inv.plan}</td>
                  <td className="px-gutter-lg py-gutter-sm text-right tabular-nums">{formatPrice(inv.amount)}</td>
                  <td className="px-gutter-lg py-gutter-sm">
                    <Badge tone="success">Paid</Badge>
                  </td>
                  <td className="px-gutter-lg py-gutter-sm text-right">
                    <button type="button" disabled title="Downloads connect with the backend" aria-label={`Download ${inv.id}`} className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-on-surface-variant disabled:opacity-50">
                      <Icon name="download" className="text-title-md" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination p={paged} noun="invoices" />
      </section>

      {/* Cancel */}
      <Section title="Cancel subscription">
        {cancelAt ? (
          <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="font-body text-body-md text-on-surface">Your subscription ends on {cancelAt}. After that your workspace becomes read-only and you can still export your data.</p>
            <button
              type="button"
              onClick={() => {
                setCancelAt(null);
                setNotice("Your plan will keep renewing as normal.");
              }}
              className="shrink-0 rounded-sm bg-primary px-gutter-md py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover"
            >
              Keep my plan
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="font-body text-body-md text-on-surface-variant">You keep access until the end of the period you&apos;ve paid for. Your data is never deleted when you cancel.</p>
            <button type="button" onClick={() => setCancelling(true)} className="shrink-0 rounded-sm border border-error/50 px-gutter-md py-2 font-label text-label-lg text-error hover:bg-error-container/50">
              Cancel subscription
            </button>
          </div>
        )}
      </Section>

      {/* Change plan dialog */}
      {target && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 sm:items-center sm:p-gutter-md">
          <div role="dialog" aria-modal="true" aria-labelledby="plan-title" className="saas-shadow w-full max-w-md rounded-t-xl border border-outline-variant bg-surface p-gutter-xl sm:rounded-xl">
            <h2 id="plan-title" className="font-headline text-headline-md text-on-surface">
              {isUpgrade ? "Upgrade" : "Switch"} to {target.name}?
            </h2>
            <dl className="mt-gutter-md flex flex-col gap-1 rounded-md bg-background p-gutter-md font-body text-body-md">
              <div className="flex justify-between">
                <dt className="text-on-surface-variant">From</dt>
                <dd>
                  {plan.name} · {formatPrice(price(plan))}/month
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-on-surface-variant">To</dt>
                <dd className="font-label text-label-lg">
                  {target.name} · {formatPrice(price(target))}/month
                </dd>
              </div>
            </dl>
            <p className="mt-gutter-md font-body text-body-md text-on-surface-variant">
              {isUpgrade
                ? "Starts today. You pay the difference for the rest of this billing period, then the new price from your next renewal."
                : `Takes effect on ${RENEWAL}. You keep your current features until then.`}
            </p>
            <div className="mt-gutter-lg flex justify-end gap-gutter-sm">
              <button type="button" onClick={() => setConfirm(null)} className="rounded-sm border border-outline-variant px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                Not now
              </button>
              <button
                type="button"
                onClick={() => {
                  setCurrent(target.key);
                  setConfirm(null);
                  setNotice(`You're now on ${target.name}. Payment changes apply once billing is connected.`);
                }}
                className="rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover"
              >
                Confirm {isUpgrade ? "upgrade" : "change"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel dialog */}
      {cancelling && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 sm:items-center sm:p-gutter-md">
          <div role="dialog" aria-modal="true" aria-labelledby="cancel-title" className="saas-shadow w-full max-w-md rounded-t-xl border border-outline-variant bg-surface p-gutter-xl sm:rounded-xl">
            <h2 id="cancel-title" className="font-headline text-headline-md text-on-surface">Cancel your subscription?</h2>
            <ul className="mt-gutter-md flex flex-col gap-gutter-sm font-body text-body-md text-on-surface">
              <li className="flex gap-2">
                <Icon name="check_circle" className="text-title-md text-success" />
                Full access until {RENEWAL}.
              </li>
              <li className="flex gap-2">
                <Icon name="check_circle" className="text-title-md text-success" />
                Patient records are kept. You can export everything at any time.
              </li>
              <li className="flex gap-2">
                <Icon name="info" className="text-title-md text-on-surface-variant" />
                Online booking and reminders stop when the plan ends.
              </li>
            </ul>
            <div className="mt-gutter-lg flex justify-end gap-gutter-sm">
              <button type="button" onClick={() => setCancelling(false)} className="rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
                Keep my plan
              </button>
              <button
                type="button"
                onClick={() => {
                  setCancelAt(RENEWAL);
                  setCancelling(false);
                  setNotice(`Your subscription will end on ${RENEWAL}.`);
                }}
                className="rounded-sm border border-error/50 px-gutter-lg py-2.5 font-label text-label-lg text-error hover:bg-error-container/50"
              >
                Cancel at period end
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
