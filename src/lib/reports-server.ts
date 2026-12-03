import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { partsIn, zonedToUtc } from "@/lib/clinic-time";
import { workspaceZone } from "@/lib/queue-data";
import { dayLabel, emptyTotals, shiftDate, type ReportBucket, type ReportTotals, type ReportsResponse } from "@/lib/reports-data";

/**
 * Reports from clinic records. Each metric is one SQL query grouped by the clinic's own calendar day, and
 * the queries run together. The database does the counting, so the cost stays flat as records grow.
 *
 * What each number means:
 * - Visits: queue entries marked done. New patients: a patient's first done visit ever.
 * - Scheduled / no-shows: past bookings (not cancelled or awaiting approval) and those marked no-show.
 * - Billed: invoices issued (not void). Collected and payment methods: payments received.
 * - Follow-ups kept: a follow-up date set at a signed consultation, with a done visit from 3 days before
 *   to 7 days after it.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const METHOD_LABEL: Record<string, string> = { UPI_WALLET: "UPI / wallet", CASH: "Cash", CARD: "Card", BANK_TRANSFER: "Bank transfer", OTHER: "Other" };

type DoctorRow = { day: string; doctor: string | null; visits: number; newPatients: number; scheduled: number; noShows: number; due: number; kept: number };

export async function getReports(workspaceId: number, opts: { outletId: string | null; days: number; doctorId: string | null }): Promise<ReportsResponse> {
  const outletId = opts.outletId && UUID.test(opts.outletId) ? opts.outletId : null;
  const doctorId = opts.doctorId && UUID.test(opts.doctorId) ? opts.doctorId : null;
  const days = opts.days;

  const tz = await workspaceZone(workspaceId);
  const clinic = await db.workspace.findUnique({ where: { id: workspaceId }, select: { dateFormat: true } });
  const dateFormat = clinic?.dateFormat ?? "DD/MM/YYYY";
  const today = partsIn(new Date(), tz).date;
  const curFrom = shiftDate(today, -(days - 1));
  const prevFrom = shiftDate(curFrom, -days);
  const tsFrom = zonedToUtc(prevFrom, 0, tz);
  const tsCurFrom = zonedToUtc(curFrom, 0, tz);
  const tsTo = zonedToUtc(shiftDate(today, 1), 0, tz);

  const byOutlet = (column: string) => (outletId ? Prisma.sql`AND ${Prisma.raw(column)} = ${outletId}::uuid` : Prisma.empty);
  const byDoctor = (column: string) => (doctorId ? Prisma.sql`AND ${Prisma.raw(column)} = ${doctorId}::uuid` : Prisma.empty);

  const [visits, bookings, billed, payments, followUps, diagnoses, doctors] = await Promise.all([
    db.$queryRaw<{ day: string; doctor: string | null; visits: number; new_patients: number }[]>`
      SELECT to_char(q."serviceDate", 'YYYY-MM-DD') AS day, q."doctorId"::text AS doctor,
             COUNT(*)::int AS visits,
             COUNT(*) FILTER (WHERE q."serviceDate" = f.first_day)::int AS new_patients
      FROM queue_entries q
      JOIN (
        SELECT "patientId", MIN("serviceDate") AS first_day FROM queue_entries
        WHERE "workspaceId" = ${workspaceId} AND status = 'DONE' GROUP BY "patientId"
      ) f ON f."patientId" = q."patientId"
      WHERE q."workspaceId" = ${workspaceId} AND q.status = 'DONE'
        AND q."serviceDate" >= ${prevFrom}::date AND q."serviceDate" <= ${today}::date
        ${byOutlet('q."outletId"')}
      GROUP BY 1, 2`,
    db.$queryRaw<{ day: string; doctor: string; scheduled: number; no_shows: number }[]>`
      SELECT to_char(("startsAt" AT TIME ZONE ${tz})::date, 'YYYY-MM-DD') AS day, "doctorId"::text AS doctor,
             COUNT(*) FILTER (WHERE status IN ('CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW'))::int AS scheduled,
             COUNT(*) FILTER (WHERE status = 'NO_SHOW')::int AS no_shows
      FROM appointments
      WHERE "workspaceId" = ${workspaceId} AND "startsAt" >= ${tsFrom} AND "startsAt" < ${tsTo} AND "startsAt" <= now()
        ${byOutlet('"outletId"')}
      GROUP BY 1, 2`,
    db.$queryRaw<{ day: string; billed: number }[]>`
      SELECT to_char(("issuedAt" AT TIME ZONE ${tz})::date, 'YYYY-MM-DD') AS day, COALESCE(SUM(total), 0)::float8 AS billed
      FROM invoices
      WHERE "workspaceId" = ${workspaceId} AND status <> 'VOID' AND "issuedAt" >= ${tsFrom} AND "issuedAt" < ${tsTo}
        ${byOutlet('"outletId"')}
      GROUP BY 1`,
    db.$queryRaw<{ day: string; method: string; amount: number }[]>`
      SELECT to_char((p."paidAt" AT TIME ZONE ${tz})::date, 'YYYY-MM-DD') AS day, p.method::text AS method,
             COALESCE(SUM(p.amount), 0)::float8 AS amount
      FROM payments p JOIN invoices i ON i.id = p."invoiceId"
      WHERE p."workspaceId" = ${workspaceId} AND p."paidAt" >= ${tsFrom} AND p."paidAt" < ${tsTo}
        ${byOutlet('i."outletId"')}
      GROUP BY 1, 2`,
    db.$queryRaw<{ day: string; doctor: string; due: number; kept: number }[]>`
      SELECT to_char(e."followUpOn", 'YYYY-MM-DD') AS day, e."doctorId"::text AS doctor, COUNT(*)::int AS due,
             COUNT(*) FILTER (WHERE EXISTS (
               SELECT 1 FROM queue_entries q
               WHERE q."patientId" = e."patientId" AND q.status = 'DONE'
                 AND q."serviceDate" BETWEEN e."followUpOn" - 3 AND e."followUpOn" + 7
             ))::int AS kept
      FROM encounters e
      WHERE e."workspaceId" = ${workspaceId} AND e."signedAt" IS NOT NULL
        AND e."followUpOn" >= ${prevFrom}::date AND e."followUpOn" <= ${today}::date
        ${byOutlet('e."outletId"')}
      GROUP BY 1, 2`,
    db.$queryRaw<{ label: string; code: string; count: number }[]>`
      SELECT d.label, COALESCE(d."icdCode", '') AS code, COUNT(*)::int AS count
      FROM diagnoses d JOIN encounters e ON e.id = d."encounterId"
      WHERE d."workspaceId" = ${workspaceId} AND e."signedAt" >= ${tsCurFrom} AND e."signedAt" < ${tsTo}
        ${byOutlet('e."outletId"')} ${byDoctor('e."doctorId"')}
      GROUP BY 1, 2
      ORDER BY 3 DESC
      LIMIT 6`,
    db.doctorProfile.findMany({
      where: { workspaceId, membership: { status: "ACTIVE" } },
      select: { id: true, speciality: true, membership: { select: { profile: { select: { fullName: true } } } } },
      orderBy: { membership: { profile: { fullName: "asc" } } },
    }),
  ]);

  // Everything counted per doctor, one row per day and doctor.
  const rows: DoctorRow[] = [];
  const blank = (day: string, doctor: string | null): DoctorRow => ({ day, doctor, visits: 0, newPatients: 0, scheduled: 0, noShows: 0, due: 0, kept: 0 });
  for (const v of visits) rows.push({ ...blank(v.day, v.doctor), visits: v.visits, newPatients: v.new_patients });
  for (const b of bookings) rows.push({ ...blank(b.day, b.doctor), scheduled: b.scheduled, noShows: b.no_shows });
  for (const f of followUps) rows.push({ ...blank(f.day, f.doctor), due: f.due, kept: f.kept });

  /** Totals for a date range, for one doctor or all. Money is for the whole outlet: invoices have no doctor. */
  const totalsFor = (from: string, to: string, doctor: string | null): ReportTotals => {
    const t = emptyTotals();
    for (const r of rows) {
      if (r.day < from || r.day > to || (doctor && r.doctor !== doctor)) continue;
      t.visits += r.visits;
      t.newPatients += r.newPatients;
      t.scheduled += r.scheduled;
      t.noShows += r.noShows;
      t.followUpsDue += r.due;
      t.followUpsKept += r.kept;
    }
    for (const b of billed) if (b.day >= from && b.day <= to) t.billed += b.billed;
    for (const p of payments) if (p.day >= from && p.day <= to) t.collected += p.amount;
    return t;
  };

  const size = days > 30 ? 7 : 1;
  const buckets: ReportBucket[] = [];
  for (let b = Math.ceil(days / size) - 1; b >= 0; b--) {
    const to = shiftDate(today, -b * size);
    const from = shiftDate(to, -(size - 1));
    buckets.push({ ...totalsFor(from, to, doctorId), label: size === 1 ? dayLabel(to, dateFormat) : `w/e ${dayLabel(to, dateFormat)}`, from, to });
  }

  const byMethod = new Map<string, number>();
  for (const p of payments) if (p.day >= curFrom) byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + p.amount);

  const doctorList = doctors.map((d) => ({ id: d.id, name: d.membership.profile.fullName, speciality: d.speciality }));
  return {
    today,
    days,
    doctors: doctorList,
    cur: totalsFor(curFrom, today, doctorId),
    prev: totalsFor(prevFrom, shiftDate(curFrom, -1), doctorId),
    buckets,
    payments: [...byMethod.entries()]
      .map(([method, amount]) => ({ method, label: METHOD_LABEL[method] ?? method, amount: Math.round(amount) }))
      .filter((p) => p.amount > 0)
      .sort((a, b) => b.amount - a.amount),
    diagnoses: diagnoses.map((d) => ({ label: d.label, code: d.code, count: d.count })),
    doctorTable: doctorList.map((d) => ({ ...d, totals: totalsFor(curFrom, today, d.id) })),
    moneyIsOutletWide: doctorId !== null,
  };
}
