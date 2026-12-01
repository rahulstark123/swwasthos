import { planByKey, type PlanKey } from "@/lib/plans";

/**
 * What a clinic can use right now, from one rule:
 * - Free trial: 7 days from the clinic's sign-up. Everything is unlimited, AI credits included.
 * - Paid: the plan it has bought, until the end of the period it paid for.
 * - Expired: the trial has ended and no paid period is running. The clinic keeps its data and falls back to
 *   its last plan's limits until it pays again.
 * Pure function, so the server, the sidebar and the billing screen all show the same answer.
 */

export const TRIAL_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export type AccessState = "trial" | "paid" | "expired";

export type Access = {
  state: AccessState;
  /** The limits that apply: the trial uses the top plan's features; expired uses the last plan's limits. */
  planKey: PlanKey;
  /** The name shown to people: "Free trial", "Max Pro", and so on. */
  label: string;
  /** Whole days left in the trial or the paid period. Null when expired. */
  daysLeft: number | null;
  /** The last day of the trial or paid period, YYYY-MM-DD. */
  endsOn: string | null;
  /** True during the trial: no limits apply. */
  unlimited: boolean;
};

export type SubscriptionRow = { plan: PlanKey; status: string; periodEnd: Date } | null;

const PLAN_FROM_DB: Record<string, PlanKey> = { BASIC: "basic", GROWTH: "growth", MAX_PRO: "max_pro", CUSTOM: "max_pro" };

/** A database subscription row, in the shape the rule reads. */
export function subscriptionRowFrom(row: { plan: string; status: string; currentPeriodEnd: Date } | null): SubscriptionRow {
  if (!row) return null;
  return { plan: PLAN_FROM_DB[row.plan] ?? "basic", status: row.status, periodEnd: row.currentPeriodEnd };
}

export function accessFor(input: { subscription: SubscriptionRow; createdAt: Date; now: Date }): Access {
  const { subscription, createdAt, now } = input;

  if (subscription && subscription.status === "ACTIVE" && subscription.periodEnd.getTime() > now.getTime()) {
    return paidAccess(subscription.plan, subscription.periodEnd, now);
  }

  // A trial is either the period recorded on the subscription, or 7 days from sign-up for clinics that
  // never had a subscription row.
  const trialEnd =
    subscription && subscription.status === "TRIALING" ? subscription.periodEnd : new Date(createdAt.getTime() + TRIAL_DAYS * DAY_MS);
  if (now.getTime() < trialEnd.getTime()) {
    return {
      state: "trial",
      planKey: "max_pro",
      label: "Free trial",
      daysLeft: daysBetween(now, trialEnd),
      endsOn: trialEnd.toISOString().slice(0, 10),
      unlimited: true,
    };
  }

  return {
    state: "expired",
    planKey: subscription?.plan ?? "basic",
    label: `${planByKey(subscription?.plan ?? "basic").name} · trial ended`,
    daysLeft: null,
    endsOn: trialEnd.toISOString().slice(0, 10),
    unlimited: false,
  };
}

function paidAccess(plan: PlanKey, periodEnd: Date, now: Date): Access {
  return {
    state: "paid",
    planKey: plan,
    label: planByKey(plan).name,
    daysLeft: daysBetween(now, periodEnd),
    endsOn: periodEnd.toISOString().slice(0, 10),
    unlimited: false,
  };
}

/** Whole days from one moment to a later one, rounded up so "less than a day" still shows as 1. */
function daysBetween(from: Date, to: Date): number {
  return Math.max(1, Math.ceil((to.getTime() - from.getTime()) / DAY_MS));
}
