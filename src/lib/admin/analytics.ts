import "server-only";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { PLANS, type PaidPlanKey } from "@/lib/plans";

const DAY = 24 * 60 * 60 * 1000;

const DB_TO_PLAN: Record<string, PaidPlanKey> = { BASIC: "basic", GROWTH: "growth", MAX_PRO: "max_pro" };

export async function platformStats() {
  await connection(); // the numbers change every request, so never prerender them
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * DAY);
  const monthAgo = new Date(now.getTime() - 30 * DAY);

  const [
    clinics,
    newClinics30,
    patients,
    subsByStatus,
    activeSubs,
    subsByPlan,
    ticketsByStatus,
    urgentOpen,
    demoTotal,
    demo7,
    demoUncontacted,
  ] = await Promise.all([
    db.workspace.count(),
    db.workspace.count({ where: { createdAt: { gte: monthAgo } } }),
    db.patient.count(),
    db.subscription.groupBy({ by: ["status"], _count: { _all: true } }),
    db.subscription.findMany({ where: { status: "ACTIVE" }, select: { plan: true, cycle: true } }),
    db.subscription.groupBy({ by: ["plan"], where: { status: { in: ["ACTIVE", "TRIALING"] } }, _count: { _all: true } }),
    db.supportTicket.groupBy({ by: ["status"], _count: { _all: true } }),
    db.supportTicket.count({ where: { priority: "URGENT", status: { not: "RESOLVED" } } }),
    db.demoRequest.count(),
    db.demoRequest.count({ where: { createdAt: { gte: weekAgo } } }),
    db.demoRequest.count({ where: { contactedAt: null } }),
  ]);

  // Monthly recurring revenue from active paid subscriptions, using the plan's per-month price.
  let mrr = 0;
  for (const sub of activeSubs) {
    const key = DB_TO_PLAN[sub.plan];
    if (!key) continue;
    const plan = PLANS.find((p) => p.key === key);
    if (!plan) continue;
    mrr += sub.cycle === "ANNUAL" ? plan.annual : plan.monthly;
  }

  const subStatus = Object.fromEntries(subsByStatus.map((r) => [r.status, r._count._all])) as Record<string, number>;
  const planCounts = Object.fromEntries(subsByPlan.map((r) => [r.plan, r._count._all])) as Record<string, number>;
  const ticketStatus = Object.fromEntries(ticketsByStatus.map((r) => [r.status, r._count._all])) as Record<string, number>;

  return {
    clinics,
    newClinics30,
    patients,
    mrr,
    activePaid: activeSubs.length,
    subStatus,
    planCounts,
    ticketStatus,
    urgentOpen,
    demoTotal,
    demo7,
    demoUncontacted,
  };
}

export type PlatformStats = Awaited<ReturnType<typeof platformStats>>;
