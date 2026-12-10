import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { clockLabel, partsIn, zonedToUtc } from "@/lib/clinic-time";
import { createPatient, findPatientByContact } from "@/lib/patient-write";
import type { QueueRow, QueueStatusKey, QueueView, ScheduledRow } from "@/lib/queue-types";

type DbStatus = "WAITING" | "IN_ROOM" | "DONE" | "LEFT";
const STATUS_OUT: Record<DbStatus, QueueStatusKey | null> = { WAITING: "waiting", IN_ROOM: "in-room", DONE: "done", LEFT: null };
const STATUS_IN: Record<QueueStatusKey, DbStatus> = { waiting: "WAITING", "in-room": "IN_ROOM", done: "DONE" };

/** How far ahead a token can be issued. Past dates are never offered. */
export const MAX_DAYS_AHEAD = 60;

type Failure = { ok: false; status: 400 | 404 | 409; error: string };
type Result<T = object> = ({ ok: true } & T) | Failure;

const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const isIsoDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

/** The date n days after a YYYY-MM-DD date. */
export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Queue tokens are per outlet and per day: T-01, T-02, and so on. */
const tokenFor = (n: number) => `T-${String(n).padStart(2, "0")}`;

function isUniqueViolation(err: unknown, field: string) {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002" && String(err.meta?.target ?? "").includes(field);
}

// A clinic's time zone almost never changes, so it is kept in memory for a few minutes instead of being
// read from the database on every request. Each server instance keeps its own small copy.
const ZONE_TTL_MS = 10 * 60 * 1000;
const zoneCache = new Map<number, { tz: string; at: number }>();

export async function workspaceZone(workspaceId: number): Promise<string> {
  const hit = zoneCache.get(workspaceId);
  if (hit && Date.now() - hit.at < ZONE_TTL_MS) return hit.tz;
  const ws = await db.workspace.findUnique({ where: { id: workspaceId }, select: { timeZone: true } });
  const tz = ws?.timeZone ?? "Asia/Kolkata";
  zoneCache.set(workspaceId, { tz, at: Date.now() });
  return tz;
}

/** Call after a clinic changes its time zone, so the new one is used straight away. */
export function forgetWorkspaceZone(workspaceId: number) {
  zoneCache.delete(workspaceId);
}

/**
 * The queue date a request asks for. Empty means today. Past dates and dates more than
 * MAX_DAYS_AHEAD away are refused.
 */
export function resolveQueueDate(timeZone: string, requested: string | null | undefined): { ok: true; date: string; today: string; maxDate: string } | Failure {
  const today = partsIn(new Date(), timeZone).date;
  const maxDate = addDays(today, MAX_DAYS_AHEAD);
  const date = requested ? requested : today;
  if (!isIsoDate(date)) return { ok: false, status: 400, error: "Choose a valid date." };
  if (date < today) return { ok: false, status: 400, error: "The queue is only shown for today and future dates." };
  if (date > maxDate) return { ok: false, status: 400, error: `You can get a token up to ${MAX_DAYS_AHEAD} days ahead.` };
  return { ok: true, date, today, maxDate };
}

/**
 * Which visits belong in one outlet's booked list. In-clinic visits carry their outlet. Video and phone
 * visits have no outlet, so they show at the outlet their booking type is linked to. A type linked to no
 * outlet, or a visit with no type, shows at the clinic's first outlet only, so it is not listed twice.
 */
async function outletVisitsWhere(workspaceId: number, outletId: string): Promise<Prisma.AppointmentWhereInput> {
  const first = await db.outlet.findFirst({ where: { workspaceId, archivedAt: null }, orderBy: { createdAt: "asc" }, select: { id: true } });
  const unassigned: Prisma.AppointmentWhereInput[] = first?.id === outletId ? [{ bookingTypeId: null }, { bookingType: { outlets: { none: {} } } }] : [];
  return {
    OR: [
      { outletId },
      { outletId: null, OR: [{ bookingType: { outlets: { some: { outletId } } } }, ...unassigned] },
    ],
  };
}

async function findOutlet(workspaceId: number, outletId: string) {
  if (!isUuid(outletId)) return null;
  return db.outlet.findFirst({ where: { id: outletId, workspaceId, archivedAt: null }, select: { id: true, name: true, branch: true } });
}

const nameOf = (p: { membership: { profile: { fullName: string } } }) => p.membership.profile.fullName;

/** The queue at one outlet for one date (today by default), plus the visits booked there that day. */
export async function getQueueView(workspaceId: number, outletId: string, requestedDate?: string | null): Promise<Result<{ view: QueueView }>> {
  const outlet = await findOutlet(workspaceId, outletId);
  if (!outlet) return { ok: false, status: 404, error: "That outlet could not be found." };
  const timeZone = await workspaceZone(workspaceId);
  const day = resolveQueueDate(timeZone, requestedDate);
  if (!day.ok) return day;
  const serviceDate = new Date(`${day.date}T00:00:00Z`);

  // Today's booked visits join the waiting list on their own. Other days wait for their day.
  if (day.date === day.today) {
    try {
      await queueBookedVisitsToday(workspaceId, outlet.id, day.date, timeZone);
    } catch (err) {
      // The queue still shows; anything not added can be checked in by hand from the booked list.
      console.error("Could not add today's booked visits to the waiting list", err);
    }
  }

  const [entries, booked, doctors] = await Promise.all([
    db.queueEntry.findMany({
      where: { workspaceId, outletId, serviceDate },
      orderBy: { arrivedAt: "asc" },
      include: {
        patient: { select: { fullName: true, mrn: true } },
        doctor: { select: { membership: { select: { profile: { select: { fullName: true } } } } } },
      },
    }),
    db.appointment.findMany({
      where: {
        workspaceId,
        ...(await outletVisitsWhere(workspaceId, outlet.id)),
        startsAt: { gte: zonedToUtc(day.date, 0, timeZone), lt: zonedToUtc(addDays(day.date, 1), 0, timeZone) },
        status: { in: ["CONFIRMED", "PENDING_APPROVAL"] },
        queueEntry: { is: null },
      },
      orderBy: { startsAt: "asc" },
      include: {
        patient: { select: { id: true, fullName: true } },
        doctor: { select: { membership: { select: { profile: { select: { fullName: true } } } } } },
        bookingType: { select: { name: true } },
      },
    }),
    db.doctorProfile.findMany({
      where: { workspaceId, membership: { status: "ACTIVE" } },
      orderBy: { membership: { profile: { fullName: "asc" } } },
      select: { id: true, speciality: true, membership: { select: { profile: { select: { fullName: true } } } } },
    }),
  ]);

  const rows: QueueRow[] = [];
  for (const e of entries) {
    const status = STATUS_OUT[e.status];
    if (!status) continue; // patients who left are not shown
    rows.push({
      id: e.id,
      token: e.token,
      patientId: e.patientId,
      patientName: e.patient.fullName,
      patientMrn: e.patient.mrn,
      doctorName: e.doctor ? nameOf(e.doctor) : null,
      reason: e.reason,
      status,
      arrivedAt: clockLabel(partsIn(e.arrivedAt, timeZone).minutes),
    });
  }

  const scheduled: ScheduledRow[] = booked.map((a) => ({
    appointmentId: a.id,
    time: clockLabel(partsIn(a.startsAt, timeZone).minutes),
    patientId: a.patient?.id ?? null,
    patientName: a.patient?.fullName ?? a.guestName ?? "Guest",
    doctorName: nameOf(a.doctor),
    visitType: a.bookingType?.name ?? null,
    status: a.status === "PENDING_APPROVAL" ? "PENDING_APPROVAL" : "CONFIRMED",
    source: a.source,
    mode: a.mode,
  }));

  return {
    ok: true,
    view: {
      outlet,
      serviceDate: day.date,
      today: day.today,
      maxDate: day.maxDate,
      entries: rows,
      scheduled,
      doctors: doctors.map((d) => ({ id: d.id, name: nameOf(d), speciality: d.speciality })),
    },
  };
}

/** Adds a patient already in the clinic to a day's queue. For a future day this issues a token in advance. */
export async function addWalkIn(
  workspaceId: number,
  input: { outletId: string; patientId: string; doctorId: string | null; reason: string; date: string | null },
): Promise<Result<{ id: string; token: string; serviceDate: string }>> {
  const outlet = await findOutlet(workspaceId, input.outletId);
  if (!outlet) return { ok: false, status: 404, error: "That outlet could not be found." };
  const timeZone = await workspaceZone(workspaceId);
  const day = resolveQueueDate(timeZone, input.date);
  if (!day.ok) return day;
  if (!isUuid(input.patientId)) return { ok: false, status: 400, error: "Choose a patient to add." };
  const patient = await db.patient.findFirst({ where: { id: input.patientId, workspaceId }, select: { id: true } });
  if (!patient) return { ok: false, status: 404, error: "That patient could not be found." };
  if (input.doctorId && !isUuid(input.doctorId)) return { ok: false, status: 400, error: "Choose a doctor from the list." };
  if (input.doctorId) {
    const doctor = await db.doctorProfile.findFirst({ where: { id: input.doctorId, workspaceId }, select: { id: true } });
    if (!doctor) return { ok: false, status: 400, error: "Choose a doctor from the list." };
  }

  const serviceDate = new Date(`${day.date}T00:00:00Z`);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const created = await db.$transaction(async (tx) => {
        const count = await tx.queueEntry.count({ where: { outletId: outlet.id, serviceDate } });
        const token = tokenFor(count + 1);
        const entry = await tx.queueEntry.create({
          data: {
            workspaceId,
            outletId: outlet.id,
            patientId: patient.id,
            doctorId: input.doctorId,
            serviceDate,
            token,
            reason: input.reason.trim() || null,
            status: "WAITING",
          },
          select: { id: true },
        });
        return { id: entry.id, token };
      });
      return { ok: true, id: created.id, token: created.token, serviceDate: day.date };
    } catch (err) {
      if (isUniqueViolation(err, "token")) continue; // another desk took this token; count again
      throw err;
    }
  }
  return { ok: false, status: 409, error: "Could not add the patient to the queue. Try again." };
}

/**
 * Checks a booked visit in to today's queue. Online bookings have no patient yet, so the front desk
 * passes the patient, and that patient is linked to the visit.
 */
export async function checkInVisit(
  workspaceId: number,
  input: { outletId: string; appointmentId: string; patientId: string | null },
): Promise<Result<{ id: string; token: string; serviceDate: string }>> {
  const outlet = await findOutlet(workspaceId, input.outletId);
  if (!outlet) return { ok: false, status: 404, error: "That outlet could not be found." };
  if (!isUuid(input.appointmentId)) return { ok: false, status: 404, error: "That visit could not be found." };
  const visit = await db.appointment.findFirst({
    where: { id: input.appointmentId, workspaceId, ...(await outletVisitsWhere(workspaceId, outlet.id)) },
    include: { queueEntry: { select: { id: true } }, bookingType: { select: { name: true } } },
  });
  if (!visit) return { ok: false, status: 404, error: "That visit could not be found." };
  if (visit.queueEntry) return { ok: false, status: 409, error: "This visit is already in the queue." };
  if (visit.status !== "CONFIRMED" && visit.status !== "PENDING_APPROVAL") {
    return { ok: false, status: 400, error: "This visit can not be checked in." };
  }

  const timeZone = await workspaceZone(workspaceId);
  const today = partsIn(new Date(), timeZone).date;
  if (partsIn(visit.startsAt, timeZone).date !== today) {
    return { ok: false, status: 400, error: "Visits are checked in on the day they are booked for." };
  }

  let patientId = visit.patientId;
  if (!patientId) {
    if (!input.patientId || !isUuid(input.patientId)) return { ok: false, status: 400, error: "Choose the patient for this visit first." };
    const patient = await db.patient.findFirst({ where: { id: input.patientId, workspaceId }, select: { id: true } });
    if (!patient) return { ok: false, status: 404, error: "That patient could not be found." };
    patientId = patient.id;
  }

  const serviceDate = new Date(`${today}T00:00:00Z`);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const created = await db.$transaction(async (tx) => {
        if (!visit.patientId) await tx.appointment.update({ where: { id: visit.id }, data: { patientId } });
        const count = await tx.queueEntry.count({ where: { outletId: outlet.id, serviceDate } });
        const entry = await tx.queueEntry.create({
          data: {
            workspaceId,
            outletId: outlet.id,
            patientId: patientId as string,
            doctorId: visit.doctorId,
            appointmentId: visit.id,
            serviceDate,
            token: tokenFor(count + 1),
            reason: visit.bookingType?.name ?? visit.note ?? null,
            status: "WAITING",
          },
          select: { id: true, token: true },
        });
        // A video or phone visit takes on this outlet once it is checked in here.
        await tx.appointment.update({ where: { id: visit.id }, data: { status: "CHECKED_IN", ...(visit.outletId ? {} : { outletId: outlet.id }) } });
        return entry;
      });
      return { ok: true, id: created.id, token: created.token, serviceDate: today };
    } catch (err) {
      if (isUniqueViolation(err, "token")) continue;
      if (isUniqueViolation(err, "appointmentId")) return { ok: false, status: 409, error: "This visit is already in the queue." };
      throw err;
    }
  }
  return { ok: false, status: 409, error: "Could not check this visit in. Try again." };
}

/**
 * Puts today's confirmed in-clinic bookings into the waiting list by themselves, so the front desk does
 * not have to check each one in. Runs whenever today's queue is opened. A visit with no patient record
 * is matched by phone or email, or gets a new record from the booking details, as a booking does.
 * Visits still waiting for approval stay out until they are approved.
 */
async function queueBookedVisitsToday(workspaceId: number, outletId: string, day: string, timeZone: string) {
  const due = await db.appointment.findMany({
    where: {
      workspaceId,
      outletId,
      status: "CONFIRMED",
      queueEntry: { is: null },
      startsAt: { gte: zonedToUtc(day, 0, timeZone), lt: zonedToUtc(addDays(day, 1), 0, timeZone) },
    },
    orderBy: { startsAt: "asc" },
    select: {
      id: true,
      doctorId: true,
      patientId: true,
      guestName: true,
      guestPhone: true,
      guestEmail: true,
      note: true,
      bookingType: { select: { name: true } },
    },
  });
  if (due.length === 0) return;

  const serviceDate = new Date(`${day}T00:00:00Z`);
  for (const visit of due) {
    let patientId = visit.patientId;
    if (!patientId) {
      const patient =
        (await findPatientByContact(workspaceId, visit.guestPhone, visit.guestEmail)) ??
        (await createPatient({
          workspaceId,
          fullName: visit.guestName || "Guest",
          dateOfBirth: null,
          sex: "UNKNOWN",
          phone: visit.guestPhone,
          email: visit.guestEmail,
          bloodGroup: null,
          emergency: null,
          allergies: [],
          conditions: [],
        }));
      patientId = patient.id;
    }
    const linkedPatientId = patientId;

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await db.$transaction(async (tx) => {
          if (!visit.patientId) await tx.appointment.update({ where: { id: visit.id }, data: { patientId: linkedPatientId } });
          const count = await tx.queueEntry.count({ where: { outletId, serviceDate } });
          await tx.queueEntry.create({
            data: {
              workspaceId,
              outletId,
              patientId: linkedPatientId,
              doctorId: visit.doctorId,
              appointmentId: visit.id,
              serviceDate,
              token: tokenFor(count + 1),
              reason: visit.bookingType?.name ?? visit.note ?? null,
              status: "WAITING",
            },
          });
          await tx.appointment.update({ where: { id: visit.id }, data: { status: "CHECKED_IN" } });
        });
        break;
      } catch (err) {
        if (isUniqueViolation(err, "token")) continue; // another desk took this token; count again
        if (isUniqueViolation(err, "appointmentId")) break; // a parallel request already queued this visit
        throw err;
      }
    }
  }
}

/** Moves a queue entry to waiting, in consultation, or completed. Only on the day of the token. */
export async function setQueueStatus(workspaceId: number, entryId: string, status: QueueStatusKey): Promise<Result> {
  if (!isUuid(entryId)) return { ok: false, status: 404, error: "That queue entry could not be found." };
  const entry = await db.queueEntry.findFirst({ where: { id: entryId, workspaceId }, select: { id: true, serviceDate: true } });
  if (!entry) return { ok: false, status: 404, error: "That queue entry could not be found." };
  const timeZone = await workspaceZone(workspaceId);
  const today = partsIn(new Date(), timeZone).date;
  const day = entry.serviceDate.toISOString().slice(0, 10);
  if (day !== today) {
    return { ok: false, status: 400, error: day > today ? "Patients are called in on the day of their token." : "This token is from a past day and can not be changed." };
  }

  const now = new Date();
  await db.queueEntry.update({
    where: { id: entry.id },
    data: {
      status: STATUS_IN[status],
      calledAt: status === "in-room" ? now : status === "waiting" ? null : undefined,
      completedAt: status === "done" ? now : null,
    },
  });
  return { ok: true };
}
