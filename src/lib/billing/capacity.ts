import "server-only";
import { db } from "@/lib/db";
import { accessFor, subscriptionRowFrom, type Access } from "@/lib/billing/access";
import { planUsage } from "@/lib/plan-usage";
import { formatCount, planByKey } from "@/lib/plans";

/**
 * How much room the clinic has left under its plan. `left` is null when there is no limit (the trial, or a plan
 * without that limit). `message` is what to show when the room is used up.
 */
export type Room = { left: number | null; message: string };

const UNLIMITED: Room = { left: null, message: "" };

/** The clinic's access right now: trial, paid or Free. */
export async function accessForWorkspace(workspaceId: number): Promise<Access> {
  const [subscription, workspace] = await Promise.all([
    db.subscription.findUnique({ where: { workspaceId }, select: { plan: true, status: true, currentPeriodEnd: true } }),
    db.workspace.findUnique({ where: { id: workspaceId }, select: { createdAt: true } }),
  ]);
  return accessFor({ subscription: subscriptionRowFrom(subscription), createdAt: workspace?.createdAt ?? new Date(), now: new Date() });
}

/** Active patients the clinic can still add. */
export async function patientRoom(workspaceId: number): Promise<Room> {
  const access = await accessForWorkspace(workspaceId);
  if (access.unlimited) return UNLIMITED;
  const plan = planByKey(access.planKey);
  const usage = await planUsage(workspaceId);
  return {
    left: Math.max(0, plan.patientLimit - usage.activePatients),
    message: `Your ${plan.name} plan allows ${formatCount(plan.patientLimit)} active patients. Upgrade the plan to add more patients.`,
  };
}

/** Locations (branches) the clinic can still add. */
export async function locationRoom(workspaceId: number): Promise<Room> {
  const access = await accessForWorkspace(workspaceId);
  if (access.unlimited) return UNLIMITED;
  const plan = planByKey(access.planKey);
  if (plan.locationLimit === null) return UNLIMITED;
  const usage = await planUsage(workspaceId);
  const allowed = plan.locationLimit;
  return {
    left: Math.max(0, allowed - usage.activeLocations),
    message: `Your ${plan.name} plan allows ${allowed} ${allowed === 1 ? "location" : "locations"}. Upgrade the plan to add more.`,
  };
}
