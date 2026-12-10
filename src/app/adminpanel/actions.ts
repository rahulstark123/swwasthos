"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { checkAdminCredentials, clearFailures, endAdminSession, loginAllowed, recordFailure, requireAdmin, startAdminSession } from "@/lib/admin/auth";

export type LoginState = { error?: string };

const PLANS = ["BASIC", "GROWTH", "MAX_PRO"] as const;
const SUB_STATUSES = ["TRIALING", "ACTIVE", "PAST_DUE", "CANCELLED"] as const;
const CYCLES = ["MONTHLY", "ANNUAL"] as const;
const TICKET_STATUSES = ["OPEN", "IN_PROGRESS", "WAITING_FOR_YOU", "RESOLVED"] as const;

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "").trim();

function pick<T extends string>(value: string, allowed: readonly T[]): T {
  if (!(allowed as readonly string[]).includes(value)) throw new Error(`Invalid value: ${value}`);
  return value as T;
}

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!(await loginAllowed())) return { error: "Too many attempts. Wait 15 minutes and try again." };
  const ok = checkAdminCredentials(text(formData, "email"), String(formData.get("password") ?? ""), text(formData, "passcode"));
  if (!ok) {
    await recordFailure();
    // One message for every wrong field, so the page does not reveal which value was wrong.
    return { error: "Sign-in details don't match. Check the email, password and passcode." };
  }
  await clearFailures();
  await startAdminSession();
  redirect("/adminpanel/overview");
}

export async function signOut(): Promise<void> {
  await endAdminSession();
  redirect("/adminpanel");
}

/** Creates or changes a clinic's subscription. Used for both upgrades and downgrades. */
export async function setSubscription(formData: FormData): Promise<void> {
  await requireAdmin();
  const workspaceId = Number(formData.get("workspaceId"));
  if (!Number.isInteger(workspaceId) || workspaceId < 1) throw new Error("Invalid workspace");

  const plan = pick(text(formData, "plan"), PLANS);
  const status = pick(text(formData, "status"), SUB_STATUSES);
  const cycle = pick(text(formData, "cycle"), CYCLES);
  const periodEnd = new Date(`${text(formData, "periodEnd")}T23:59:59+05:30`);
  if (Number.isNaN(periodEnd.getTime())) throw new Error("Invalid period end date");

  await db.subscription.upsert({
    where: { workspaceId },
    create: { workspaceId, plan, cycle, status, currentPeriodEnd: periodEnd, cancelAtPeriodEnd: status === "CANCELLED" },
    update: { plan, cycle, status, currentPeriodEnd: periodEnd, cancelAtPeriodEnd: status === "CANCELLED" },
  });
  revalidatePath("/adminpanel", "layout");
}

export async function replyToTicket(formData: FormData): Promise<void> {
  await requireAdmin();
  const ticketId = text(formData, "ticketId");
  const body = text(formData, "body").slice(0, 2000);
  const status = pick(text(formData, "status"), TICKET_STATUSES);

  const ticket = await db.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true, workspaceId: true } });
  if (!ticket) throw new Error("Ticket not found");

  await db.$transaction(async (t) => {
    if (body) {
      await t.supportMessage.create({
        data: { workspaceId: ticket.workspaceId, ticketId: ticket.id, fromSupport: true, authorName: "Swwasth OS Support", body },
      });
    }
    await t.supportTicket.update({ where: { id: ticket.id }, data: { status } });
  });
  revalidatePath("/adminpanel", "layout");
}

export async function setTicketStatus(formData: FormData): Promise<void> {
  await requireAdmin();
  const ticketId = text(formData, "ticketId");
  const status = pick(text(formData, "status"), TICKET_STATUSES);
  await db.supportTicket.update({ where: { id: ticketId }, data: { status } });
  revalidatePath("/adminpanel", "layout");
}

export async function setDemoContacted(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = text(formData, "id");
  const contacted = text(formData, "contacted") === "1";
  await db.demoRequest.update({ where: { id }, data: { contactedAt: contacted ? new Date() : null } });
  revalidatePath("/adminpanel", "layout");
}
