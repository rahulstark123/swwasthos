import type { PlanKey } from "@/lib/plans";

/**
 * The plan-change rule. Clinics can move up, never down: Free (after the trial) to Basic to Growth to Max Pro.
 * Moving from monthly to annual on the same plan is allowed, because it is a longer commitment. Annual back to
 * monthly is not. Pure function, shared by the server (which enforces it) and the screen (which explains it).
 */

export type Cycle = "MONTHLY" | "ANNUAL";
export type Subscription = { plan: PlanKey; cycle: Cycle };

const RANK: Record<PlanKey, number> = { free: 0, basic: 1, growth: 2, max_pro: 3 };

export type ChangeDecision = { ok: true } | { ok: false; reason: string };

export const DOWNGRADE_MESSAGE = "Downgrades are not available on Swwasth OS. To move to a lower plan, contact support.";

export function decideChange(current: Subscription | null, target: Subscription): ChangeDecision {
  // A clinic with no subscription yet can choose any plan.
  if (!current) return { ok: true };
  if (RANK[target.plan] > RANK[current.plan]) return { ok: true };
  if (target.plan === current.plan) {
    if (target.cycle === current.cycle) return { ok: false, reason: "You are already on this plan." };
    if (current.cycle === "MONTHLY" && target.cycle === "ANNUAL") return { ok: true };
  }
  return { ok: false, reason: DOWNGRADE_MESSAGE };
}

/** What one payment buys, in paise: monthly is one month's price; annual is twelve months billed yearly. */
export function amountPaise(monthlyRupees: number, annualRupeesPerMonth: number, cycle: Cycle): number {
  const rupees = cycle === "ANNUAL" ? annualRupeesPerMonth * 12 : monthlyRupees;
  return Math.round(rupees * 100);
}

/** When the period bought by a payment ends, counted from the moment it is paid. */
export function periodEndFrom(start: Date, cycle: Cycle): Date {
  const end = new Date(start);
  if (cycle === "ANNUAL") end.setUTCFullYear(end.getUTCFullYear() + 1);
  else end.setUTCMonth(end.getUTCMonth() + 1);
  return end;
}
