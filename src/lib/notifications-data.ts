import "server-only";
import { db } from "@/lib/db";
import { formatClinicDateTime } from "@/lib/date-format";

/**
 * Alerts for the people in a clinic. Each person picks which events they want (Settings > Notifications);
 * when one of those events happens, an alert is written for them. The bell shows them. Nothing is pushed live.
 */

const BOOLEAN_KEYS = ["newBooking", "approval", "cancellation"] as const;
const UUID = /^[0-9a-f-]{36}$/i;

export type AlertPrefs = {
  newBooking: boolean;
  approval: boolean;
  cancellation: boolean;
};

export const DEFAULT_ALERTS: AlertPrefs = {
  newBooking: true,
  approval: true,
  cancellation: true,
};

/** Reads a saved row (or none). Anything missing or wrong falls back to the default. */
export function alertsFrom(raw: unknown): AlertPrefs {
  const o: Record<string, unknown> = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const flag = (key: (typeof BOOLEAN_KEYS)[number]) => {
    const v = o[key];
    return typeof v === "boolean" ? v : DEFAULT_ALERTS[key];
  };
  return {
    newBooking: flag("newBooking"),
    approval: flag("approval"),
    cancellation: flag("cancellation"),
  };
}

/** Checks settings sent from the browser. Every switch must be on or off. */
export function checkAlerts(input: unknown): { value: AlertPrefs } | { error: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { error: "Send the alert settings as an object." };
  const o = input as Record<string, unknown>;
  for (const key of BOOLEAN_KEYS) {
    if (typeof o[key] !== "boolean") return { error: "Each alert must be on or off." };
  }
  return { value: alertsFrom(o) };
}

export async function alertsFor(membershipId: string): Promise<AlertPrefs> {
  const row = await db.notificationSetting.findUnique({
    where: { membershipId },
    select: { newBooking: true, approval: true, cancellation: true },
  });
  return alertsFrom(row);
}

export async function saveAlerts(workspaceId: number, membershipId: string, prefs: AlertPrefs): Promise<void> {
  await db.notificationSetting.upsert({
    where: { membershipId },
    create: { workspaceId, membershipId, ...prefs },
    update: { ...prefs },
  });
}

export type InboxItem = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  href: string | null;
  createdAt: string;
  read: boolean;
};

/** A person's alerts, newest first, and how many they have not read yet. */
export async function inboxFor(membershipId: string, limit: number): Promise<{ unread: number; items: InboxItem[] }> {
  const [rows, unread] = await Promise.all([
    db.staffNotification.findMany({
      where: { membershipId },
      orderBy: { createdAt: "desc" },
      take: limit,
      select: { id: true, kind: true, title: true, body: true, href: true, readAt: true, createdAt: true },
    }),
    db.staffNotification.count({ where: { membershipId, readAt: null } }),
  ]);
  return {
    unread,
    items: rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      title: r.title,
      body: r.body,
      href: r.href,
      createdAt: r.createdAt.toISOString(),
      read: r.readAt !== null,
    })),
  };
}

/** Marks the given alerts read, or all of them when no ids are passed. */
export async function markRead(membershipId: string, ids: string[] | null): Promise<void> {
  const safeIds = ids?.filter((id) => UUID.test(id));
  await db.staffNotification.updateMany({
    where: { membershipId, readAt: null, ...(safeIds ? { id: { in: safeIds } } : {}) },
    data: { readAt: new Date() },
  });
}

export type OnlineBooking = {
  workspaceId: number;
  appointmentId: string;
  doctorId: string; // DoctorProfile id
  requiresApproval: boolean;
  guestName: string;
  startsAt: Date;
  timeZone: string;
};

/**
 * Writes an alert for everyone who asked to hear about this kind of booking. Doctors hear only about their
 * own bookings; the owner, administrators and reception hear about all of them. Never throws, so a failed
 * alert cannot fail the booking itself.
 */
export async function alertOnlineBooking(b: OnlineBooking): Promise<void> {
  try {
    const people = await db.membership.findMany({
      where: { workspaceId: b.workspaceId, status: "ACTIVE" },
      select: {
        id: true,
        role: true,
        notificationSetting: { select: { newBooking: true, approval: true, cancellation: true } },
        doctor: { select: { id: true } },
      },
    });
    const recipients = people.filter((p) => {
      const prefs = alertsFrom(p.notificationSetting);
      if (!(b.requiresApproval ? prefs.approval : prefs.newBooking)) return false;
      return p.role !== "DOCTOR" || p.doctor?.id === b.doctorId;
    });
    if (recipients.length === 0) return;

    const clinic = await db.workspace.findUnique({ where: { id: b.workspaceId }, select: { dateFormat: true } });
    const when = formatClinicDateTime(b.startsAt, clinic?.dateFormat ?? "DD/MM/YYYY", b.timeZone);
    await db.staffNotification.createMany({
      data: recipients.map((p) => ({
        workspaceId: b.workspaceId,
        membershipId: p.id,
        kind: b.requiresApproval ? "approval" : "new_booking",
        title: b.requiresApproval ? "A booking needs your approval" : "New online booking",
        body: `${b.guestName} · ${when}`,
        href: "/appointments",
      })),
    });
  } catch (err) {
    console.error("[notifications] could not write the booking alert:", err);
  }
}
