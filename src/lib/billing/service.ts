import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { planByKey, type PaidPlanKey, type PlanKey } from "@/lib/plans";
import { createOrder, publicKeyId, signatureMatches } from "@/lib/billing/razorpay";
import { amountPaise, decideChange, periodEndFrom, type Cycle, type Subscription } from "@/lib/billing/change";
import { accessFor, subscriptionRowFrom } from "@/lib/billing/access";

const PLAN_FROM_DB: Record<string, PlanKey> = { BASIC: "basic", GROWTH: "growth", MAX_PRO: "max_pro", CUSTOM: "max_pro" };
const PLAN_TO_DB: Record<PaidPlanKey, "BASIC" | "GROWTH" | "MAX_PRO"> = { basic: "BASIC", growth: "GROWTH", max_pro: "MAX_PRO" };

export type CurrentSubscription = Subscription & { status: string; periodEnd: string | null; planName: string };

export async function currentSubscription(workspaceId: number): Promise<CurrentSubscription | null> {
  const row = await db.subscription.findUnique({ where: { workspaceId }, select: { plan: true, cycle: true, status: true, currentPeriodEnd: true } });
  if (!row) return null;
  const plan = PLAN_FROM_DB[row.plan] ?? "basic";
  return {
    plan,
    cycle: row.cycle,
    status: row.status,
    periodEnd: row.currentPeriodEnd.toISOString().slice(0, 10),
    planName: planByKey(plan).name,
  };
}

/** Everything the billing screen shows: the current plan and the payments made. No card or secret data. */
export async function billingSummary(workspaceId: number) {
  const [current, transactions] = await Promise.all([
    currentSubscription(workspaceId),
    db.billingTransaction.findMany({
      where: { workspaceId, status: "PAID" },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, plan: true, cycle: true, amountPaise: true, currency: true, status: true, paidAt: true, createdAt: true, periodEnd: true },
    }),
  ]);
  const [subscription, workspace] = await Promise.all([
    db.subscription.findUnique({ where: { workspaceId }, select: { plan: true, status: true, currentPeriodEnd: true } }),
    db.workspace.findUnique({ where: { id: workspaceId }, select: { createdAt: true } }),
  ]);
  const access = accessFor({ subscription: subscriptionRowFrom(subscription), createdAt: workspace?.createdAt ?? new Date(), now: new Date() });
  return {
    keyId: publicKeyId(),
    access: { state: access.state, planKey: access.planKey, label: access.label, daysLeft: access.daysLeft, endsOn: access.endsOn },
    current,
    transactions: transactions.map((t) => ({
      id: t.id,
      date: (t.paidAt ?? t.createdAt).toISOString().slice(0, 10),
      plan: planByKey(PLAN_FROM_DB[t.plan] ?? "basic").name,
      cycle: t.cycle,
      amountInr: Math.round(t.amountPaise / 100),
      currency: t.currency,
      periodEnd: t.periodEnd ? t.periodEnd.toISOString().slice(0, 10) : null,
    })),
  };
}

type Failure = { ok: false; status: 400 | 404 | 409 | 500; error: string };

/**
 * Starts a payment for a plan. Refuses any change the rule forbids (no downgrades), records the order as
 * CREATED, and returns what Razorpay Checkout needs. Nothing is charged until the customer pays.
 */
export async function startCheckout(input: { workspaceId: number; profileId: string; plan: PaidPlanKey; cycle: Cycle }): Promise<
  | { ok: true; orderId: string; amountPaise: number; currency: string; keyId: string; planName: string; cycle: Cycle }
  | Failure
> {
  const current = await currentSubscription(input.workspaceId);
  const decision = decideChange(current, { plan: input.plan, cycle: input.cycle });
  if (!decision.ok) return { ok: false, status: 409, error: decision.reason };

  const plan = planByKey(input.plan);
  const paise = amountPaise(plan.monthly, plan.annual, input.cycle);
  const receipt = `swx-${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`;
  let order: { id: string };
  try {
    order = await createOrder({
      amountPaise: paise,
      currency: "INR",
      receipt,
      notes: { workspaceId: String(input.workspaceId), plan: input.plan, cycle: input.cycle },
    });
  } catch (err) {
    return { ok: false, status: 500, error: err instanceof Error ? err.message : "Could not start the payment. Try again." };
  }

  await db.billingTransaction.create({
    data: {
      workspaceId: input.workspaceId,
      profileId: input.profileId,
      plan: PLAN_TO_DB[input.plan],
      cycle: input.cycle,
      amountPaise: paise,
      currency: "INR",
      status: "CREATED",
      provider: "razorpay",
      providerOrderId: order.id,
    },
  });
  return { ok: true, orderId: order.id, amountPaise: paise, currency: "INR", keyId: publicKeyId(), planName: plan.name, cycle: input.cycle };
}

/**
 * Confirms a payment after Razorpay Checkout returns. The signature must match this order, and the
 * payment is applied once: a repeated confirmation changes nothing. A payment for a lower plan than the
 * clinic already has is recorded but does not lower the plan.
 */
export async function confirmPayment(input: { workspaceId: number; orderId: string; paymentId: string; signature: string }): Promise<
  { ok: true; alreadyConfirmed: boolean; planName: string; periodEnd: string } | Failure
> {
  if (!signatureMatches(input.orderId, input.paymentId, input.signature)) {
    return { ok: false, status: 400, error: "The payment could not be verified. If money was taken, contact support with your receipt." };
  }
  const tx = await db.billingTransaction.findFirst({ where: { providerOrderId: input.orderId, workspaceId: input.workspaceId } });
  if (!tx) return { ok: false, status: 404, error: "That payment could not be found for this clinic." };

  const target = PLAN_FROM_DB[tx.plan] ?? "basic";
  const planName = planByKey(target).name;
  if (tx.status === "PAID") {
    return { ok: true, alreadyConfirmed: true, planName, periodEnd: (tx.periodEnd ?? new Date()).toISOString().slice(0, 10) };
  }

  const now = new Date();
  const periodEnd = periodEndFrom(now, tx.cycle as Cycle);
  const current = await currentSubscription(input.workspaceId);
  const applies = decideChange(current, { plan: target, cycle: tx.cycle as Cycle }).ok;

  await db.$transaction(async (t) => {
    await t.billingTransaction.update({
      where: { id: tx.id },
      data: { status: "PAID", providerPaymentId: input.paymentId, paidAt: now, periodEnd },
    });
    if (applies) {
      await t.subscription.upsert({
        where: { workspaceId: input.workspaceId },
        create: { workspaceId: input.workspaceId, plan: tx.plan, cycle: tx.cycle, status: "ACTIVE", currentPeriodEnd: periodEnd },
        update: { plan: tx.plan, cycle: tx.cycle, status: "ACTIVE", currentPeriodEnd: periodEnd, cancelAtPeriodEnd: false },
      });
    }
  });
  return { ok: true, alreadyConfirmed: false, planName, periodEnd: periodEnd.toISOString().slice(0, 10) };
}
