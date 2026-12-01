import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { emailError } from "@/lib/auth/validation";
import { addDaysISO, slotsFor, toMinutes, toTime, type Availability, type BookingRules, type BookingType, type VisitMode } from "@/lib/booking-data";
import { ONLINE_LOCATION, type PublicBookingPage, type PublicBusyTime } from "@/lib/public-booking-types";

/** How many days ahead the public page loads. A doctor's own rules can allow fewer. */
const WINDOW_DAYS = 120;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^\d{2}:\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type DbMode = "IN_CLINIC" | "VIDEO" | "PHONE";
const toUiMode = (m: DbMode): VisitMode => (m === "IN_CLINIC" ? "in-clinic" : m === "VIDEO" ? "video" : "phone");
const toDbMode = (m: VisitMode): DbMode => (m === "in-clinic" ? "IN_CLINIC" : m === "video" ? "VIDEO" : "PHONE");

/** The clinic's date and minutes past midnight for an instant, in the clinic's time zone. */
function partsIn(date: Date, timeZone: string): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const iso = `${get("year")}-${String(get("month")).padStart(2, "0")}-${String(get("day")).padStart(2, "0")}`;
  return { date: iso, minutes: (get("hour") % 24) * 60 + get("minute") };
}

/** The real instant for a wall-clock time (YYYY-MM-DD plus minutes) in a time zone. */
function zonedToUtc(date: string, minutes: number, timeZone: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const wall = Date.UTC(y, m - 1, d, 0, minutes);
  const wallOf = (ms: number) => {
    const p = partsIn(new Date(ms), timeZone);
    const [yy, mm, dd] = p.date.split("-").map(Number);
    return Date.UTC(yy, mm - 1, dd, 0, p.minutes);
  };
  let ms = wall;
  for (let i = 0; i < 2; i++) ms = wall - (wallOf(ms) - ms); // two passes settle daylight-saving changes
  return new Date(ms);
}

const isUuid = (value: string) => UUID.test(value);

type Schedule = {
  availability: Availability[];
  rules: Record<string, BookingRules>;
  daysOff: { doctorId: string; date: string }[];
  busy: PublicBusyTime[];
};

/** Weekly hours, rules, days off and booked times for the given dates, read in one go. */
async function loadSchedule(
  client: Prisma.TransactionClient,
  opts: { workspaceId: number; timeZone: string; from: string; to: string; doctorId?: string },
): Promise<Schedule> {
  const scope = { workspaceId: opts.workspaceId, ...(opts.doctorId ? { doctorId: opts.doctorId } : {}) };
  const [rules, ruleSets, offs, appts] = await Promise.all([
    client.availabilityRule.findMany({ where: scope, select: { doctorId: true, outletId: true, weekday: true, startMinute: true, endMinute: true } }),
    client.bookingRuleSet.findMany({ where: scope, select: { doctorId: true, minNoticeHours: true, maxDaysAhead: true, bufferMin: true } }),
    client.timeOff.findMany({
      where: { ...scope, date: { gte: new Date(`${opts.from}T00:00:00Z`), lt: new Date(`${opts.to}T00:00:00Z`) } },
      select: { doctorId: true, date: true },
    }),
    client.appointment.findMany({
      where: {
        ...scope,
        status: { not: "CANCELLED" },
        startsAt: { gte: zonedToUtc(opts.from, 0, opts.timeZone), lt: zonedToUtc(opts.to, 0, opts.timeZone) },
      },
      select: { doctorId: true, startsAt: true, endsAt: true },
    }),
  ]);

  const byPlace = new Map<string, Availability>();
  for (const r of rules) {
    const locationId = r.outletId ?? ONLINE_LOCATION;
    const key = `${r.doctorId}|${locationId}`;
    let entry = byPlace.get(key);
    if (!entry) {
      entry = { doctorId: r.doctorId, locationId, weekly: {} };
      byPlace.set(key, entry);
    }
    entry.weekly[r.weekday] = [...(entry.weekly[r.weekday] ?? []), { start: toTime(r.startMinute), end: toTime(r.endMinute) }];
  }

  const rulesByDoctor: Record<string, BookingRules> = {};
  for (const rs of ruleSets) {
    rulesByDoctor[rs.doctorId] = { minNoticeHours: rs.minNoticeHours, maxDaysAhead: rs.maxDaysAhead, bufferMin: rs.bufferMin };
  }

  return {
    availability: [...byPlace.values()],
    rules: rulesByDoctor,
    daysOff: offs.map((o) => ({ doctorId: o.doctorId, date: o.date.toISOString().slice(0, 10) })),
    busy: appts.map((a) => {
      const start = partsIn(a.startsAt, opts.timeZone);
      return {
        doctorId: a.doctorId,
        date: start.date,
        time: toTime(start.minutes),
        durationMin: Math.round((a.endsAt.getTime() - a.startsAt.getTime()) / 60000),
        status: "confirmed" as const,
      };
    }),
  };
}

function toBookingType(
  t: { id: string; name: string; description: string | null; durationMin: number; modes: DbMode[]; doctorId: string; price: unknown; requiresApproval: boolean; active: boolean },
  outletIds: string[],
): BookingType {
  return {
    id: t.id,
    name: t.name,
    description: t.description ?? "",
    durationMin: t.durationMin,
    modes: t.modes.map(toUiMode),
    doctorId: t.doctorId,
    outletIds,
    price: Number(t.price),
    requiresApproval: t.requiresApproval,
    active: t.active,
  };
}

/** Everything the public booking page needs for one clinic, or null if the address is not in use. */
export async function getPublicBookingPage(slug: string): Promise<PublicBookingPage | null> {
  const workspace = await db.workspace.findUnique({ where: { bookingSlug: slug }, select: { id: true, name: true, timeZone: true } });
  if (!workspace) return null;

  const now = partsIn(new Date(), workspace.timeZone);
  const [outletRows, doctorRows, typeRows, schedule] = await Promise.all([
    db.outlet.findMany({
      where: { workspaceId: workspace.id, archivedAt: null },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, branch: true, address: true, hoursLabel: true },
    }),
    db.doctorProfile.findMany({
      where: { workspaceId: workspace.id, membership: { status: "ACTIVE" } },
      select: { id: true, speciality: true, membership: { select: { profile: { select: { fullName: true } } } } },
    }),
    db.bookingType.findMany({
      where: { workspaceId: workspace.id, active: true },
      orderBy: { createdAt: "asc" },
      include: { outlets: { select: { outletId: true } } },
    }),
    loadSchedule(db, { workspaceId: workspace.id, timeZone: workspace.timeZone, from: now.date, to: addDaysISO(now.date, WINDOW_DAYS) }),
  ]);

  const activeOutlets = new Set(outletRows.map((o) => o.id));
  return {
    slug,
    clinicName: workspace.name,
    timeZone: workspace.timeZone,
    now,
    doctors: doctorRows.map((d) => ({ id: d.id, name: d.membership.profile.fullName, speciality: d.speciality })),
    outlets: outletRows.map((o) => ({ id: o.id, name: o.name, branch: o.branch, address: o.address, hours: o.hoursLabel ?? "" })),
    bookingTypes: typeRows.map((t) => toBookingType(t, t.outlets.map((o) => o.outletId).filter((id) => activeOutlets.has(id)))),
    availability: schedule.availability,
    rules: { ...schedule.rules },
    daysOff: schedule.daysOff,
    busy: schedule.busy,
  };
}

export type PublicBookingInput = {
  typeId: string;
  locationId: string;
  mode: VisitMode;
  date: string;
  time: string;
  name: string;
  email: string;
  phone: string;
  note: string;
  consent: boolean;
};

export type PublicBookingResult =
  | { ok: true; id: string; status: "CONFIRMED" | "PENDING_APPROVAL" }
  | { ok: false; status: 400 | 404 | 409; error: string; fieldErrors?: Record<string, string> };

/**
 * Saves a visit booked on the public page. The slot is checked again inside the transaction, so
 * two patients cannot take the same time. Nothing is sent to the patient from here.
 */
export async function bookPublicSlot(slug: string, input: PublicBookingInput): Promise<PublicBookingResult> {
  const workspace = await db.workspace.findUnique({ where: { bookingSlug: slug }, select: { id: true, timeZone: true } });
  if (!workspace) return { ok: false, status: 404, error: "This booking page does not exist." };

  const fieldErrors: Record<string, string> = {};
  const name = input.name.trim();
  if (!name) fieldErrors.name = "Enter your full name.";
  else if (name.length > 100) fieldErrors.name = "Use 100 characters or fewer.";
  const email = input.email.trim();
  const emailProblem = emailError(email);
  if (emailProblem) fieldErrors.email = emailProblem;
  const phone = input.phone.trim();
  if (input.mode === "phone" && !phone) fieldErrors.phone = "Enter a phone number so the doctor can call you.";
  const note = input.note.trim();
  if (note.length > 500) fieldErrors.note = "Keep the reason to 500 characters or fewer.";
  if (!input.consent) fieldErrors.consent = "Agree to the privacy notice to book.";
  if (Object.keys(fieldErrors).length > 0) return { ok: false, status: 400, error: "Please check the highlighted details.", fieldErrors };
  if (!ISO_DATE.test(input.date) || !CLOCK.test(input.time)) return { ok: false, status: 400, error: "Choose a day and time." };
  if (!isUuid(input.typeId)) return { ok: false, status: 400, error: "That service is not available." };

  const row = await db.bookingType.findFirst({
    where: { id: input.typeId, workspaceId: workspace.id, active: true },
    include: { outlets: { select: { outletId: true } } },
  });
  if (!row || !row.modes.includes(toDbMode(input.mode))) return { ok: false, status: 400, error: "That service is not offered this way." };

  const outletIds = row.outlets.map((o) => o.outletId);
  let locationId = ONLINE_LOCATION;
  let outletId: string | null = null;
  if (input.mode === "in-clinic") {
    const invalid = { ok: false as const, status: 400 as const, error: "Choose a location for this visit." };
    if (!isUuid(input.locationId) || !outletIds.includes(input.locationId)) return invalid;
    const outlet = await db.outlet.findFirst({ where: { id: input.locationId, workspaceId: workspace.id, archivedAt: null }, select: { id: true } });
    if (!outlet) return invalid;
    locationId = outlet.id;
    outletId = outlet.id;
  }

  const type = toBookingType(row, outletIds);
  const timeZone = workspace.timeZone;
  return db.$transaction(async (tx) => {
    const schedule = await loadSchedule(tx, {
      workspaceId: workspace.id,
      timeZone,
      from: input.date,
      to: addDaysISO(input.date, 1),
      doctorId: type.doctorId,
    });
    const free = slotsFor({
      type,
      locationId,
      date: input.date,
      taken: schedule.busy,
      avail: schedule.availability,
      rules: schedule.rules,
      off: schedule.daysOff,
      now: partsIn(new Date(), timeZone),
    });
    if (!free.includes(input.time)) {
      return { ok: false, status: 409, error: "That time is no longer free. Choose another time." } as const;
    }

    const startsAt = zonedToUtc(input.date, toMinutes(input.time), timeZone);
    const endsAt = new Date(startsAt.getTime() + type.durationMin * 60000);
    const created = await tx.appointment.create({
      data: {
        workspaceId: workspace.id,
        outletId,
        doctorId: type.doctorId,
        bookingTypeId: type.id,
        mode: toDbMode(input.mode),
        startsAt,
        endsAt,
        status: type.requiresApproval ? "PENDING_APPROVAL" : "CONFIRMED",
        source: "ONLINE",
        guestName: name,
        guestEmail: email.toLowerCase(),
        guestPhone: phone || null,
        note: note || null,
        consentAt: new Date(),
      },
      select: { id: true, status: true },
    });
    return { ok: true, id: created.id, status: created.status as "CONFIRMED" | "PENDING_APPROVAL" } as const;
  });
}
