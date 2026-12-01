import "server-only";
import { db } from "@/lib/db";
import { partsIn, zonedToUtc } from "@/lib/clinic-time";

/**
 * The facts an assistant answer is built from. Counts and totals only: no patient names, phone numbers,
 * e-mails or staff names ever leave the database here. Groups smaller than SMALL are reported as "under 5"
 * so that a few people cannot be picked out of a chart.
 */

export type FactsContext = { workspaceId: number; timeZone: string; today: string };

const SMALL = 5;
const shown = (n: number) => (n < SMALL ? `under ${SMALL}` : n);
const rupees = (v: unknown) => Math.round(Number(v ?? 0));

const addMonths = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};

/** The clinic's month as instants (for timestamps) and as dates (for the queue's date column). */
function monthBounds(month: string, tz: string) {
  const next = addMonths(month, 1);
  return {
    from: zonedToUtc(`${month}-01`, 0, tz),
    to: zonedToUtc(`${next}-01`, 0, tz),
    dayFrom: new Date(`${month}-01T00:00:00Z`),
    dayTo: new Date(`${next}-01T00:00:00Z`),
  };
}

async function performanceFor(ctx: FactsContext, month: string) {
  const b = monthBounds(month, ctx.timeZone);
  const [byStatus, newPatients, queueTokens] = await Promise.all([
    db.appointment.groupBy({ by: ["status"], where: { workspaceId: ctx.workspaceId, startsAt: { gte: b.from, lt: b.to } }, _count: { _all: true } }),
    db.patient.count({ where: { workspaceId: ctx.workspaceId, createdAt: { gte: b.from, lt: b.to } } }),
    db.queueEntry.count({ where: { workspaceId: ctx.workspaceId, serviceDate: { gte: b.dayFrom, lt: b.dayTo } } }),
  ]);
  const count = (status: string) => byStatus.find((r) => r.status === status)?._count._all ?? 0;
  const appointments = byStatus.reduce((sum, r) => sum + r._count._all, 0);
  return {
    month,
    appointments,
    attended: count("CHECKED_IN") + count("COMPLETED"),
    noShows: shown(count("NO_SHOW")),
    cancelled: shown(count("CANCELLED")),
    newPatients,
    queueTokens,
  };
}

async function performance(ctx: FactsContext) {
  const month = ctx.today.slice(0, 7);
  return { thisMonth: await performanceFor(ctx, month), lastMonth: await performanceFor(ctx, addMonths(month, -1)) };
}

async function moneyFor(ctx: FactsContext, month: string) {
  const b = monthBounds(month, ctx.timeZone);
  const [billed, payments] = await Promise.all([
    db.invoice.aggregate({
      where: { workspaceId: ctx.workspaceId, issuedAt: { gte: b.from, lt: b.to }, status: { not: "VOID" } },
      _sum: { total: true, amountPaid: true },
      _count: { _all: true },
    }),
    db.payment.groupBy({ by: ["method"], where: { workspaceId: ctx.workspaceId, paidAt: { gte: b.from, lt: b.to } }, _sum: { amount: true } }),
  ]);
  return {
    month,
    invoices: billed._count._all,
    billedInr: rupees(billed._sum.total),
    collectedInr: rupees(billed._sum.amountPaid),
    paymentsByMethodInr: Object.fromEntries(payments.map((p) => [p.method, rupees(p._sum.amount)])),
  };
}

async function finance(ctx: FactsContext) {
  const month = ctx.today.slice(0, 7);
  return { thisMonth: await moneyFor(ctx, month), lastMonth: await moneyFor(ctx, addMonths(month, -1)) };
}

async function outstanding(ctx: FactsContext) {
  const rows = await db.invoice.findMany({
    where: { workspaceId: ctx.workspaceId, status: { in: ["ISSUED", "PARTIALLY_PAID"] } },
    select: { total: true, amountPaid: true, issuedAt: true },
    take: 20000,
  });
  const byAge: Record<string, number> = { "0-30 days": 0, "31-60 days": 0, "61-90 days": 0, "over 90 days": 0 };
  let bills = 0;
  let amount = 0;
  const now = Date.now();
  for (const r of rows) {
    const due = Number(r.total) - Number(r.amountPaid);
    if (due <= 0) continue;
    bills++;
    amount += due;
    const days = (now - r.issuedAt.getTime()) / 86400000;
    const band = days <= 30 ? "0-30 days" : days <= 60 ? "31-60 days" : days <= 90 ? "61-90 days" : "over 90 days";
    byAge[band] += due;
  }
  return { unpaidBills: bills, unpaidInr: rupees(amount), unpaidByAgeInr: Object.fromEntries(Object.entries(byAge).map(([k, v]) => [k, rupees(v)])) };
}

async function growth(ctx: FactsContext) {
  const current = ctx.today.slice(0, 7);
  const months = Array.from({ length: 6 }, (_, i) => addMonths(current, i - 5));
  const created = await db.patient.findMany({
    where: { workspaceId: ctx.workspaceId, createdAt: { gte: zonedToUtc(`${months[0]}-01`, 0, ctx.timeZone) } },
    select: { createdAt: true },
    take: 50000,
  });
  const perMonth = new Map(months.map((m) => [m, 0]));
  for (const p of created) {
    const key = partsIn(p.createdAt, ctx.timeZone).date.slice(0, 7);
    if (perMonth.has(key)) perMonth.set(key, (perMonth.get(key) ?? 0) + 1);
  }
  const totalPatients = await db.patient.count({ where: { workspaceId: ctx.workspaceId } });
  return { totalPatients, newPatientsByMonth: months.map((m) => ({ month: m, newPatients: perMonth.get(m) ?? 0 })) };
}

async function patientMix(ctx: FactsContext) {
  const [total, sexRows, dobRows, problemRows, withAllergies] = await Promise.all([
    db.patient.count({ where: { workspaceId: ctx.workspaceId } }),
    db.patient.groupBy({ by: ["sex"], where: { workspaceId: ctx.workspaceId }, _count: { _all: true } }),
    db.patient.findMany({ where: { workspaceId: ctx.workspaceId, dateOfBirth: { not: null } }, select: { dateOfBirth: true }, take: 50000 }),
    db.problem.groupBy({
      by: ["name"],
      where: { workspaceId: ctx.workspaceId, status: { in: ["ACTIVE", "CONTROLLED"] } },
      _count: { _all: true },
    }),
    db.patient.count({ where: { workspaceId: ctx.workspaceId, allergies: { some: {} } } }),
  ]);

  const bands: Record<string, number> = { "under 18": 0, "18-39": 0, "40-59": 0, "60 and over": 0 };
  const today = new Date(`${ctx.today}T00:00:00Z`);
  for (const p of dobRows) {
    const dob = p.dateOfBirth as Date;
    let age = today.getUTCFullYear() - dob.getUTCFullYear();
    if (today.getUTCMonth() < dob.getUTCMonth() || (today.getUTCMonth() === dob.getUTCMonth() && today.getUTCDate() < dob.getUTCDate())) age--;
    const band = age < 18 ? "under 18" : age < 40 ? "18-39" : age < 60 ? "40-59" : "60 and over";
    bands[band]++;
  }
  const sexLabel: Record<string, string> = { FEMALE: "Female", MALE: "Male", OTHER: "Other", UNKNOWN: "Not recorded" };
  const conditions = problemRows.map((r) => ({ name: r.name, patients: r._count._all })).sort((a, b) => b.patients - a.patients);
  const shownConditions = conditions.filter((c) => c.patients >= SMALL).slice(0, 8);

  return {
    totalPatients: total,
    bySex: Object.fromEntries(sexRows.map((r) => [sexLabel[r.sex] ?? r.sex, shown(r._count._all)])),
    ageBands: Object.fromEntries(Object.entries(bands).map(([k, v]) => [k, shown(v)])),
    topConditions: shownConditions,
    patientsWithAllergies: shown(withAllergies),
  };
}

async function attendanceLast30(ctx: FactsContext) {
  const from = zonedToUtc(addDays(ctx.today, -30), 0, ctx.timeZone);
  const to = zonedToUtc(addDays(ctx.today, 1), 0, ctx.timeZone);
  const byStatus = await db.appointment.groupBy({
    by: ["status"],
    where: { workspaceId: ctx.workspaceId, startsAt: { gte: from, lt: to } },
    _count: { _all: true },
  });
  const count = (status: string) => byStatus.find((r) => r.status === status)?._count._all ?? 0;
  const total = byStatus.reduce((sum, r) => sum + r._count._all, 0);
  const held = count("CHECKED_IN") + count("COMPLETED") + count("NO_SHOW");
  const pct = (n: number, d: number) => (d === 0 ? "no visits yet" : `${Math.round((n / d) * 100)}%`);
  return {
    period: "last 30 days",
    bookings: total,
    noShowRate: pct(count("NO_SHOW"), held),
    cancellationRate: pct(count("CANCELLED"), total),
  };
}

async function doctorLoad(ctx: FactsContext) {
  const month = ctx.today.slice(0, 7);
  const b = monthBounds(month, ctx.timeZone);
  const [rows, doctors] = await Promise.all([
    db.appointment.groupBy({
      by: ["doctorId"],
      where: { workspaceId: ctx.workspaceId, startsAt: { gte: b.from, lt: b.to }, status: { not: "CANCELLED" } },
      _count: { _all: true },
    }),
    db.doctorProfile.findMany({ where: { workspaceId: ctx.workspaceId }, select: { id: true, speciality: true } }),
  ]);
  const speciality = new Map(doctors.map((d) => [d.id, d.speciality]));
  // Doctors are named by position, not by name, so staff names are not sent to the model.
  const sorted = [...rows].sort((a, b) => b._count._all - a._count._all);
  return {
    month,
    doctors: sorted.map((r, i) => ({ doctor: `Doctor ${i + 1}`, speciality: speciality.get(r.doctorId) ?? "", visits: shown(r._count._all) })),
  };
}

async function bookingSources(ctx: FactsContext) {
  const month = ctx.today.slice(0, 7);
  const b = monthBounds(month, ctx.timeZone);
  const rows = await db.appointment.groupBy({
    by: ["source"],
    where: { workspaceId: ctx.workspaceId, startsAt: { gte: b.from, lt: b.to } },
    _count: { _all: true },
  });
  const label: Record<string, string> = { ONLINE: "Online booking page", FRONT_DESK: "Front desk", PATIENT_PORTAL: "Patient portal" };
  return { month, bySource: Object.fromEntries(rows.map((r) => [label[r.source] ?? r.source, shown(r._count._all)])) };
}

async function queueToday(ctx: FactsContext) {
  const rows = await db.queueEntry.groupBy({
    by: ["status"],
    where: { workspaceId: ctx.workspaceId, serviceDate: new Date(`${ctx.today}T00:00:00Z`) },
    _count: { _all: true },
  });
  const count = (status: string) => rows.find((r) => r.status === status)?._count._all ?? 0;
  return { date: ctx.today, waiting: count("WAITING"), inConsultation: count("IN_ROOM"), completed: count("DONE"), left: count("LEFT") };
}

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The facts for one question. Unknown ids return nothing; the caller checks the id first. */
export async function buildFacts(questionId: string, ctx: FactsContext): Promise<Record<string, unknown>> {
  switch (questionId) {
    case "performance":
      return { performance: await performance(ctx) };
    case "full_analysis": {
      const [perf, money, grow] = await Promise.all([performance(ctx), finance(ctx), growth(ctx)]);
      return { performance: perf, finance: money, growth: grow };
    }
    case "patient_mix":
      return { patientMix: await patientMix(ctx) };
    case "growth":
      return { growth: await growth(ctx) };
    case "finance":
      return { finance: await finance(ctx) };
    case "outstanding":
      return { outstanding: await outstanding(ctx) };
    case "doctor_load":
      return { doctorLoad: await doctorLoad(ctx) };
    case "no_shows":
      return { attendance: await attendanceLast30(ctx) };
    case "booking_sources":
      return { bookingSources: await bookingSources(ctx) };
    case "queue_today":
      return { queueToday: await queueToday(ctx) };
    default:
      return {};
  }
}
