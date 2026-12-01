import "server-only";
import { db } from "@/lib/db";
import { partsIn, zonedToUtc } from "@/lib/clinic-time";
import { addDays, workspaceZone } from "@/lib/queue-data";

/**
 * The dashboard's numbers, from the database, for one outlet (or the whole clinic when no outlet is given).
 * Everything here is counted for the clinic's own today, in its own time zone.
 */

const isUuid = (value: string | null) => !!value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const rupees = (v: unknown) => Math.round(Number(v ?? 0));

export type DashboardData = {
  today: string;
  stats: {
    appointmentsToday: number;
    waiting: number;
    inConsultation: number;
    seenToday: number;
    collectedToday: number;
    outstanding: number;
    unpaidInvoices: number;
  };
  liveQueue: { id: string; token: string; patientName: string; doctorName: string | null; reason: string | null; status: "waiting" | "in-room" }[];
  followUps: { patientId: string; patientName: string; dueOn: string; overdue: boolean }[];
  recentInvoices: { id: string; number: string; patientName: string; totalInr: number; paidInr: number; status: string }[];
  attention: { id: string; label: string; href: string; count: number }[];
};

export async function getDashboard(workspaceId: number, outletIdInput: string | null): Promise<DashboardData> {
  const outletId = isUuid(outletIdInput) ? outletIdInput : null;
  const tz = await workspaceZone(workspaceId);
  const today = partsIn(new Date(), tz).date;
  const dayFrom = zonedToUtc(today, 0, tz);
  const dayTo = zonedToUtc(addDays(today, 1), 0, tz);
  const serviceDate = new Date(`${today}T00:00:00Z`);
  const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const outletWhere = outletId ? { outletId } : {};
  const invoiceOutlet = outletId ? { invoice: { outletId } } : {};

  const [
    appointmentsToday,
    pendingApprovals,
    queueCounts,
    seenToday,
    collected,
    outstanding,
    liveRows,
    followRows,
    invoiceRows,
    unpaidOld,
    newPatients,
  ] = await Promise.all([
    db.appointment.count({
      where: { workspaceId, ...outletWhere, startsAt: { gte: dayFrom, lt: dayTo }, status: { not: "CANCELLED" } },
    }),
    db.appointment.count({ where: { workspaceId, ...outletWhere, status: "PENDING_APPROVAL", startsAt: { gte: new Date() } } }),
    db.queueEntry.groupBy({
      by: ["status"],
      where: { workspaceId, ...outletWhere, serviceDate },
      _count: { _all: true },
    }),
    db.queueEntry.count({ where: { workspaceId, ...outletWhere, serviceDate, status: "DONE" } }),
    db.payment.aggregate({ where: { workspaceId, paidAt: { gte: dayFrom, lt: dayTo }, ...invoiceOutlet }, _sum: { amount: true } }),
    db.invoice.aggregate({
      where: { workspaceId, ...outletWhere, status: { in: ["ISSUED", "PARTIALLY_PAID"] } },
      _sum: { total: true, amountPaid: true },
      _count: { _all: true },
    }),
    db.queueEntry.findMany({
      where: { workspaceId, ...outletWhere, serviceDate, status: { in: ["WAITING", "IN_ROOM"] } },
      orderBy: { arrivedAt: "asc" },
      take: 20,
      include: {
        patient: { select: { fullName: true } },
        doctor: { select: { membership: { select: { profile: { select: { fullName: true } } } } } },
      },
    }),
    // The latest signed consultation for each patient that set a follow-up date in the last 30 days or the next 14.
    db.encounter.findMany({
      where: {
        workspaceId,
        ...outletWhere,
        signedAt: { not: null },
        followUpOn: { gte: new Date(`${addDays(today, -30)}T00:00:00Z`), lte: new Date(`${addDays(today, 14)}T00:00:00Z`) },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: { patientId: true, followUpOn: true, patient: { select: { fullName: true } } },
    }),
    db.invoice.findMany({
      where: { workspaceId, ...outletWhere },
      orderBy: { issuedAt: "desc" },
      take: 4,
      select: { id: true, number: true, total: true, amountPaid: true, status: true, patient: { select: { fullName: true } } },
    }),
    db.invoice.count({ where: { workspaceId, ...outletWhere, status: { in: ["ISSUED", "PARTIALLY_PAID"] }, issuedAt: { lt: monthAgo } } }),
    db.patient.count({ where: { workspaceId, createdAt: { gte: weekAgo } } }),
  ]);

  const count = (status: string) => queueCounts.find((r) => r.status === status)?._count._all ?? 0;
  const outstandingInr = rupees(Number(outstanding._sum.total ?? 0) - Number(outstanding._sum.amountPaid ?? 0));

  // One follow-up per patient: the first row is the latest consultation because rows are newest first.
  const seenPatients = new Set<string>();
  const followUps: DashboardData["followUps"] = [];
  for (const row of followRows) {
    if (seenPatients.has(row.patientId) || !row.followUpOn) continue;
    seenPatients.add(row.patientId);
    const dueOn = row.followUpOn.toISOString().slice(0, 10);
    followUps.push({ patientId: row.patientId, patientName: row.patient.fullName, dueOn, overdue: dueOn < today });
  }
  followUps.sort((a, b) => a.dueOn.localeCompare(b.dueOn));

  const overdueFollowUps = followUps.filter((f) => f.overdue).length;
  const attention = [
    { id: "approvals", label: "Booking requests waiting for your approval", href: "/appointments", count: pendingApprovals },
    { id: "overdue", label: "Follow-ups overdue", href: "/dashboard", count: overdueFollowUps },
    { id: "old-bills", label: "Bills unpaid for more than 30 days", href: "/billing", count: unpaidOld },
    { id: "new", label: "New patients this week", href: "/patients", count: newPatients },
  ].filter((a) => a.count > 0);

  return {
    today,
    stats: {
      appointmentsToday,
      waiting: count("WAITING"),
      inConsultation: count("IN_ROOM"),
      seenToday,
      collectedToday: rupees(collected._sum.amount),
      outstanding: outstandingInr,
      unpaidInvoices: outstanding._count._all,
    },
    liveQueue: liveRows.map((e) => ({
      id: e.id,
      token: e.token,
      patientName: e.patient.fullName,
      doctorName: e.doctor ? e.doctor.membership.profile.fullName : null,
      reason: e.reason,
      status: e.status === "IN_ROOM" ? "in-room" : "waiting",
    })),
    followUps: followUps.slice(0, 8),
    recentInvoices: invoiceRows.map((i) => ({
      id: i.id,
      number: i.number,
      patientName: i.patient.fullName,
      totalInr: rupees(i.total),
      paidInr: rupees(i.amountPaid),
      status: i.status,
    })),
    attention,
  };
}
