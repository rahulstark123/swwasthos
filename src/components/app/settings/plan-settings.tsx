"use client";

import { useState } from "react";
import { invalidateApi, useApi } from "@/lib/use-api";
import { useDateFormatter, useWorkspace } from "../workspace-context";
import { Badge, Icon } from "../ui";
import { Pagination, usePagination } from "../pagination";
import { Field, input, Notice, Section } from "./settings-ui";
import PlanComparison from "@/components/plans/plan-comparison";
import { useToast } from "@/components/toast";
import { formatCount, formatPrice, PLANS, planByKey, type Plan, type PlanKey } from "@/lib/plans";
import { decideChange, type Cycle } from "@/lib/billing/change";
import type { PlanUsage } from "@/lib/plan-usage";

type CurrentPlan = { plan: PlanKey; cycle: Cycle; status: string; periodEnd: string | null; planName: string };
type Transaction = { id: string; date: string; plan: string; cycle: Cycle; amountInr: number; currency: string; periodEnd: string | null };
type Access = { state: "trial" | "paid" | "free"; planKey: PlanKey; label: string; daysLeft: number | null; endsOn: string | null };
type Summary = { keyId: string; access: Access; current: CurrentPlan | null; transactions: Transaction[] };

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayInstance = { open(): void; on(event: "payment.failed", cb: (r: { error?: { description?: string } }) => void): void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

const NO_TRANSACTIONS: Transaction[] = [];
const CHECKOUT_SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";


/** Loads Razorpay's payment window once. The card details are typed there, never into this app. */
function loadCheckout(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const script = document.createElement("script");
    script.src = CHECKOUT_SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("The payment window could not load. Check your connection and try again."));
    document.body.appendChild(script);
  });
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
  const [cycle, setCycle] = useState<Cycle>("MONTHLY");
  const [confirm, setConfirm] = useState<PlanKey | null>(null);
  const [paying, setPaying] = useState(false);
  const toast = useToast();

  // Both through the shared cache. A non-owner gets 403 from /api/billing, shown as a message.
  const billing = useApi<Summary>("/api/billing");
  const usageState = useApi<PlanUsage>("/api/plan/usage", 60_000);
  const summary = billing.data ?? null;
  const forbidden = billing.errorStatus === 403 ? billing.error : null;
  const loadError = billing.error && billing.errorStatus !== 403 && !summary ? billing.error : null;
  const usage = usageState.data ?? null;
  const usageFailed = Boolean(usageState.error) && !usage;
  const paged = usePagination(summary?.transactions ?? NO_TRANSACTIONS, 5, [5, 10, 25]);

  /** After a payment: the plan, the payments, the sidebar plan box and the AI allowance all changed. */
  const { reload: reloadWorkspace } = useWorkspace();
  const fmtDate = useDateFormatter();
  const reloadSummary = async () => {
    invalidateApi("/api/assistant");
    invalidateApi("/api/dashboard");
    reloadWorkspace();
    await billing.reload();
  };

  const current = summary?.current ?? null;
  const currentPlan = current ? planByKey(current.plan) : null;
  // The limits that apply now. The trial is unlimited; otherwise the paid plan, or the Free plan's limits.
  const limitsPlan = summary && summary.access.state !== "trial" ? planByKey(summary.access.planKey) : null;
  const price = (p: Plan) => (cycle === "MONTHLY" ? p.monthly : p.annual);
  const target = confirm ? planByKey(confirm) : null;
  const decision = confirm ? decideChange(current, { plan: confirm, cycle }) : null;

  /** Upgrades only. Razorpay takes the payment; the server checks the signature before the plan changes. */
  const pay = async () => {
    if (!confirm) return;
    setPaying(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: confirm, cycle }),
        cache: "no-store",
      });
      const order = await res.json().catch(() => null);
      if (!res.ok) throw new Error(order?.error ?? "The payment could not be started. Try again.");

      await loadCheckout();
      if (!window.Razorpay) throw new Error("The payment window is not available. Refresh the page and try again.");
      const razorpay = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        order_id: order.orderId,
        name: "Health by Rasim Labs",
        description: `${order.planName} plan, ${order.cycle === "ANNUAL" ? "billed yearly" : "billed monthly"}`,
        theme: { color: "#0a0a0a" },
        modal: { ondismiss: () => setPaying(false) },
        handler: async (r: RazorpayResponse) => {
          try {
            const verify = await fetch("/api/billing/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id: r.razorpay_order_id,
                razorpay_payment_id: r.razorpay_payment_id,
                razorpay_signature: r.razorpay_signature,
              }),
              cache: "no-store",
            });
            const body = await verify.json().catch(() => null);
            if (!verify.ok) throw new Error(body?.error ?? "The payment could not be confirmed.");
            setConfirm(null);
            toast.success(`You're now on ${body.planName}. Your plan runs until ${fmtDate(body.periodEnd)}.`);
            await reloadSummary();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "The payment could not be confirmed.");
          } finally {
            setPaying(false);
          }
        },
      });
      razorpay.on("payment.failed", (r) => {
        toast.error(r.error?.description ?? "The payment did not go through. You were not charged for this plan.");
        setPaying(false);
      });
      razorpay.open();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The payment could not be started. Try again.");
      setPaying(false);
    }
  };

  if (forbidden) {
    return <Notice>{forbidden} Ask the clinic owner to manage the plan.</Notice>;
  }

  return (
    <>
      {loadError && <Notice tone="warning">{loadError}</Notice>}

      {/* Current plan */}
      <section className="card-shadow flex flex-col gap-gutter-lg rounded-lg bg-primary p-gutter-lg text-on-primary" aria-label="Current plan">
        <div>
          <p className="font-label text-label-sm uppercase tracking-wider text-soft-mint">Current plan</p>
          {summary?.access.state === "trial" ? (
            <>
              <p className="font-headline text-headline-md text-on-primary">
                Free trial · {summary.access.daysLeft} {summary.access.daysLeft === 1 ? "day" : "days"} left
              </p>
              <p className="font-body text-body-sm text-soft-mint">
                Every feature and limit is unlocked until {summary.access.endsOn ? fmtDate(summary.access.endsOn) : "the end of the trial"}. Choose a plan before then to keep going.
              </p>
            </>
          ) : summary?.access.state === "free" ? (
            <>
              <p className="font-headline text-headline-md text-on-primary">Free plan</p>
              <p className="font-body text-body-sm text-soft-mint">
                {current?.periodEnd ? `Your paid plan ended on ${fmtDate(current.periodEnd)}. ` : "Your trial has ended. "}
                You can keep using the essentials for free. Upgrade any time for more patients, locations and features.
              </p>
            </>
          ) : currentPlan && current ? (
            <>
              <p className="font-headline text-headline-md text-on-primary">
                {currentPlan.name} · {formatPrice(current.cycle === "ANNUAL" ? currentPlan.annual : currentPlan.monthly)}
                <span className="font-body text-body-md text-soft-mint">/month{current.cycle === "ANNUAL" ? ", billed yearly" : ""}</span>
              </p>
              <p className="font-body text-body-sm text-soft-mint">
                {current.periodEnd ? `Current period ends ${fmtDate(current.periodEnd)}. Pay again before then to keep this plan.` : "No period set yet."}
              </p>
            </>
          ) : summary ? (
            <p className="font-headline text-headline-md text-on-primary">No paid plan yet</p>
          ) : (
            // Still loading: a placeholder, not "No paid plan yet", which would be wrong for a paying clinic.
            <span aria-hidden="true" className="mt-1 block h-8 w-64 animate-pulse rounded-sm bg-on-primary/20" />
          )}
          <p className="mt-1 font-body text-body-sm text-soft-mint">Active patients are those registered or seen in the last 12 months.</p>
        </div>
        <div className="grid grid-cols-3 gap-gutter-md border-t border-primary-hover pt-gutter-md">
          <UsageStat label="Active patients" used={usage?.activePatients} limit={limitsPlan?.patientLimit ?? null} failed={usageFailed} />
          <UsageStat label="Locations" used={usage?.activeLocations} limit={limitsPlan?.locationLimit ?? null} failed={usageFailed} />
          <UsageStat label="Staff logins (not doctors)" used={usage?.activeStaff} limit={limitsPlan?.staffLimit ?? null} failed={usageFailed} />
        </div>
      </section>

      {/* Plans */}
      <Section
        title="Change plan"
        description="You can move up to a higher plan at any time. Downgrades are not available."
        action={
          <div role="group" aria-label="Billing cycle" className="inline-flex shrink-0 rounded-full border border-outline-variant bg-surface-container-low p-1">
            {(["MONTHLY", "ANNUAL"] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={cycle === c}
                onClick={() => setCycle(c)}
                className={`whitespace-nowrap rounded-full px-gutter-md py-1 font-label text-label-lg ${cycle === c ? "bg-primary text-on-primary" : "text-on-surface-variant hover:text-on-surface"}`}
              >
                {c === "MONTHLY" ? "Monthly" : "Annual · save ~20%"}
              </button>
            ))}
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2 xl:grid-cols-4">
          {PLANS.map((p) => {
            // The Free plan is where a clinic lands when the trial ends. It is not bought, so it has no button.
            const isFree = p.key === "free";
            const isCurrent = isFree ? summary?.access.state === "free" : current?.plan === p.key && current?.cycle === cycle;
            const allowed = isFree ? null : decideChange(current, { plan: p.key, cycle });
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
                ) : isFree ? (
                  <p className="py-2 text-center font-body text-body-sm text-on-surface-variant">Included after the free trial</p>
                ) : allowed?.ok ? (
                  <button type="button" onClick={() => setConfirm(p.key)} className="rounded-full bg-primary py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover">
                    {current ? `Upgrade to ${p.name}` : `Choose ${p.name}`}
                  </button>
                ) : (
                  <p className="py-2 text-center font-body text-body-sm text-on-surface-variant">{allowed?.reason}</p>
                )}
              </article>
            );
          })}
        </div>
        <p className="font-body text-body-sm text-on-surface-variant">
          Above {formatCount(planByKey("max_pro").patientLimit)} active patients, or a group of hospitals:{" "}
          <span className="font-label text-label-lg text-primary">contact us for a custom plan</span>.
        </p>
      </Section>

      <Section title="Compare plans" description="What each plan includes. Limits count the clinic's current usage.">
        <PlanComparison />
      </Section>

      {/* Payments */}
      <Section title="How you pay" description="Each payment covers one period: a month, or a year on the annual plan.">
        <div className="flex items-center gap-gutter-md">
          <span className="flex h-10 w-14 items-center justify-center rounded-sm border border-outline-variant bg-background">
            <Icon name="credit_card" className="text-title-lg text-on-surface-variant" />
          </span>
          <p className="font-body text-body-md text-on-surface">Payments are taken by Razorpay in its secure window. Health never sees or stores card details.</p>
        </div>
        <Notice>When a period ends, the plan stays until that date. Pay again to continue. Nothing renews automatically.</Notice>
      </Section>

      {/* Billing details */}
      <Section title="Billing details" description="Printed on your subscription invoices." onSave={() => {}}>
        <div className="grid grid-cols-1 gap-gutter-md xl:grid-cols-2">
          <Field label="Billing email" hint="Invoices and payment receipts go here.">
            <input type="email" placeholder="accounts@your-clinic.example" className={input} />
          </Field>
          <Field label="Name on invoice">
            <input placeholder="Your clinic's legal name" className={input} />
          </Field>
          <Field label="Tax ID (optional)">
            <input placeholder="Not set" className={input} />
          </Field>
          <Field label="Billing address">
            <input placeholder="Registered address" className={input} />
          </Field>
        </div>
        <Notice>Saving billing details is not connected yet.</Notice>
      </Section>

      {/* Transactions */}
      <section className="card-shadow rounded-lg border border-outline-variant bg-surface" aria-label="Payments">
        <header className="border-b border-outline-variant px-gutter-lg py-gutter-md">
          <h2 className="font-title text-title-md text-on-surface">Payments</h2>
          <p className="font-body text-body-sm text-on-surface-variant">Your payments to Health, newest first.</p>
        </header>
        {summary && summary.transactions.length === 0 ? (
          <p className="px-gutter-lg py-gutter-lg font-body text-body-md text-on-surface-variant">No payments yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <caption className="sr-only">Payments, newest first</caption>
              <thead className="bg-background font-label text-label-md text-on-surface-variant">
                <tr>
                  {["Reference", "Date", "Plan", "Amount", "Period ends"].map((h, i) => (
                    <th key={h} scope="col" className={`px-gutter-lg py-gutter-sm font-semibold ${i === 3 ? "text-right" : ""}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant font-body text-body-md text-on-surface">
                {paged.pageItems.map((t) => (
                  <tr key={t.id}>
                    <td className="whitespace-nowrap px-gutter-lg py-gutter-sm font-mono text-mono-md">{t.id.slice(0, 8).toUpperCase()}</td>
                    <td className="whitespace-nowrap px-gutter-lg py-gutter-sm">{fmtDate(t.date)}</td>
                    <td className="px-gutter-lg py-gutter-sm">
                      {t.plan} · {t.cycle === "ANNUAL" ? "yearly" : "monthly"}
                    </td>
                    <td className="px-gutter-lg py-gutter-sm text-right tabular-nums">₹{formatCount(t.amountInr)}</td>
                    <td className="whitespace-nowrap px-gutter-lg py-gutter-sm">{t.periodEnd ? fmtDate(t.periodEnd) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination p={paged} noun="payments" />
      </section>

      {/* Change plan dialog */}
      {target && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 sm:items-center sm:p-gutter-md">
          <div role="dialog" aria-modal="true" aria-labelledby="plan-title" className="saas-shadow w-full max-w-md rounded-t-xl border border-outline-variant bg-surface p-gutter-xl sm:rounded-xl">
            <h2 id="plan-title" className="font-headline text-headline-md text-on-surface">
              Upgrade to {target.name}?
            </h2>
            <dl className="mt-gutter-md flex flex-col gap-1 rounded-md bg-background p-gutter-md font-body text-body-md">
              <div className="flex justify-between">
                <dt className="text-on-surface-variant">From</dt>
                <dd>{current && currentPlan ? `${currentPlan.name} · ${formatPrice(current.cycle === "ANNUAL" ? currentPlan.annual : currentPlan.monthly)}/month` : "No paid plan"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-on-surface-variant">To</dt>
                <dd className="font-label text-label-lg">
                  {target.name} · {formatPrice(price(target))}/month
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-on-surface-variant">Pay now</dt>
                <dd className="font-label text-label-lg tabular-nums">
                  {formatPrice(cycle === "ANNUAL" ? target.annual * 12 : target.monthly)}
                  {cycle === "ANNUAL" ? " for 12 months" : " for 1 month"}
                </dd>
              </div>
            </dl>
            <p className="mt-gutter-md font-body text-body-md text-on-surface-variant">
              The new plan starts when the payment is confirmed. You pay for the full period of the new plan; unused time on the old plan is not refunded.
            </p>
            {decision && !decision.ok && (
              <p role="alert" className="mt-gutter-md rounded-sm bg-error-container px-gutter-md py-2 font-body text-body-sm text-on-error-container">
                {decision.reason}
              </p>
            )}
            <div className="mt-gutter-lg flex justify-end gap-gutter-sm">
              <button type="button" disabled={paying} onClick={() => setConfirm(null)} className="rounded-full border border-outline-variant px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50">
                Not now
              </button>
              <button type="button" disabled={paying || !decision?.ok} onClick={pay} className="rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50">
                {paying ? "Opening payment…" : `Pay ${formatPrice(cycle === "ANNUAL" ? target.annual * 12 : target.monthly)}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
