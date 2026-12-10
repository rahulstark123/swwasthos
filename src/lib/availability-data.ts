import "server-only";
import { db } from "@/lib/db";
import { partsIn } from "@/lib/clinic-time";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Weekly hours, booking rules and days off for the clinic's doctors. Hours are stored per doctor and per
 * location (an outlet, or null for online visits). They are the same rows the public booking page reads.
 */

export const ONLINE_LOCATION = "online";
const NOTICE_OPTIONS = [0, 1, 2, 4, 12, 24, 48];
const WINDOW_OPTIONS = [7, 14, 30, 60, 90];
const BUFFER_OPTIONS = [0, 5, 10, 15];
const MAX_RANGES_PER_DAY = 6;
const DEFAULT_RULES = { minNoticeHours: 2, maxDaysAhead: 30, bufferMin: 5 };

export type TimeRangeDto = { start: string; end: string };
export type WeeklyDto = Record<string, TimeRangeDto[]>;
export type RulesDto = { minNoticeHours: number; maxDaysAhead: number; bufferMin: number };
export type Row = { weekday: number; startMinute: number; endMinute: number };

const toMinutes = (t: string) => {
  const m = /^(\d{2}):(\d{2})$/.exec(t);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
};
const toTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** Checks the weekly hours sent from the screen. Returns the first problem as a sentence, or the rows to save. */
export function checkWeekly(weekly: unknown): { error: string } | { value: Row[] } {
  if (!weekly || typeof weekly !== "object" || Array.isArray(weekly)) return { error: "Send the weekly hours as a list by day." };
  const rows: Row[] = [];
  for (const [key, ranges] of Object.entries(weekly as Record<string, unknown>)) {
    const weekday = Number(key);
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return { error: "Days must be Sunday to Saturday." };
    if (!Array.isArray(ranges)) return { error: "Each day needs a list of hours." };
    if (ranges.length > MAX_RANGES_PER_DAY) return { error: `Up to ${MAX_RANGES_PER_DAY} time ranges a day.` };
    const day: { startMinute: number; endMinute: number }[] = [];
    for (const r of ranges as Array<Record<string, unknown>>) {
      const start = typeof r?.start === "string" ? toMinutes(r.start) : null;
      const end = typeof r?.end === "string" ? toMinutes(r.end) : null;
      if (start === null || end === null) return { error: "Times must look like 09:00." };
      if (end <= start) return { error: "An end time must be after its start time." };
      day.push({ startMinute: start, endMinute: end });
    }
    day.sort((a, b) => a.startMinute - b.startMinute);
    for (let i = 1; i < day.length; i++) {
      if (day[i].startMinute < day[i - 1].endMinute) return { error: "Time ranges on the same day must not overlap." };
    }
    for (const d of day) rows.push({ weekday, ...d });
  }
  return { value: rows };
}

/** Checks the booking rules. Only the values the screen offers are accepted. */
export function checkRules(rule: unknown): { error: string } | { value: RulesDto } {
  const r = (rule ?? {}) as Record<string, unknown>;
  const notice = Number(r.minNoticeHours);
  const ahead = Number(r.maxDaysAhead);
  const buffer = Number(r.bufferMin);
  if (!NOTICE_OPTIONS.includes(notice)) return { error: "Pick a minimum notice from the list." };
  if (!WINDOW_OPTIONS.includes(ahead)) return { error: "Pick a booking window from the list." };
  if (!BUFFER_OPTIONS.includes(buffer)) return { error: "Pick a gap between appointments from the list." };
  return { value: { minNoticeHours: notice, maxDaysAhead: ahead, bufferMin: buffer } };
}

/** Checks a day off: a calendar date (YYYY-MM-DD) that is today or later in the clinic's time zone. */
export function checkDate(value: unknown, today: string): { error: string } | { value: string } {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return { error: "Pick a date." };
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return { error: "Pick a real date." };
  if (value < today) return { error: "A day off must be today or later." };
  return { value };
}

type Viewer = { workspaceId: number; profileId: string; role: string; permissions: readonly string[] };

/** Anyone with Clinic setup (owners and administrators) can change any doctor's hours. A doctor can change their own. */
export function canEditDoctor(viewer: Viewer, doctorProfileId: string) {
  if (viewer.permissions.includes("clinic")) return true;
  return viewer.role === "DOCTOR" && viewer.profileId === doctorProfileId;
}

/** The clinic's current date (YYYY-MM-DD) in its own time zone. */
export async function clinicToday(workspaceId: number) {
  const ws = await db.workspace.findUnique({ where: { id: workspaceId }, select: { timeZone: true } });
  return partsIn(new Date(), ws?.timeZone ?? "Asia/Kolkata").date;
}

/** Active doctors in the clinic, with the outlets each one works from. */
export async function doctorsFor(workspaceId: number) {
  const rows = await db.doctorProfile.findMany({
    where: { workspaceId, membership: { status: "ACTIVE" } },
    orderBy: { membership: { createdAt: "asc" } },
    select: {
      id: true,
      speciality: true,
      membership: {
        select: {
          profileId: true,
          profile: { select: { fullName: true } },
          outlets: { select: { outlet: { select: { id: true, name: true, branch: true, archivedAt: true } } } },
        },
      },
    },
  });
  return rows.map((d) => ({
    id: d.id,
    profileId: d.membership.profileId,
    name: d.membership.profile.fullName,
    speciality: d.speciality,
    outlets: d.membership.outlets
      .map((o) => o.outlet)
      .filter((o) => !o.archivedAt)
      .map((o) => ({ id: o.id, name: `${o.name}, ${o.branch}` })),
  }));
}

export type DoctorRow = Awaited<ReturnType<typeof doctorsFor>>[number];

/** A location is valid for a doctor when it is one of their outlets, or the online (video and phone) hours. */
export function locationAllowed(doctor: DoctorRow, locationId: string) {
  return locationId === ONLINE_LOCATION || doctor.outlets.some((o) => o.id === locationId);
}

/** Everything the availability screen needs. Falls back to the first doctor when the requested one is not found. */
export async function availabilityFor(workspaceId: number, requestedDoctorId: string | null) {
  const [doctors, today] = await Promise.all([doctorsFor(workspaceId), clinicToday(workspaceId)]);
  const doctor = doctors.find((d) => d.id === requestedDoctorId) ?? doctors[0] ?? null;
  if (!doctor) {
    return { today, doctors: [], doctorId: null, locations: [], hours: {}, rules: DEFAULT_RULES, daysOff: [] };
  }

  const [rules, ruleSet, offs] = await Promise.all([
    db.availabilityRule.findMany({
      where: { workspaceId, doctorId: doctor.id },
      select: { outletId: true, weekday: true, startMinute: true, endMinute: true },
    }),
    db.bookingRuleSet.findUnique({ where: { doctorId: doctor.id }, select: { minNoticeHours: true, maxDaysAhead: true, bufferMin: true } }),
    db.timeOff.findMany({
      where: { workspaceId, doctorId: doctor.id, date: { gte: new Date(`${today}T00:00:00Z`) } },
      orderBy: { date: "asc" },
      select: { id: true, date: true, reason: true },
    }),
  ]);

  // Hours keyed by location: "online" for video and phone, otherwise the outlet id.
  const hours: Record<string, WeeklyDto> = {};
  for (const r of rules) {
    const key = r.outletId ?? ONLINE_LOCATION;
    const weekly = (hours[key] ??= {});
    (weekly[String(r.weekday)] ??= []).push({ start: toTime(r.startMinute), end: toTime(r.endMinute) });
  }
  for (const weekly of Object.values(hours)) {
    for (const day of Object.keys(weekly)) weekly[day].sort((a, b) => a.start.localeCompare(b.start));
  }

  return {
    today,
    doctors: doctors.map(({ id, name, speciality }) => ({ id, name, speciality })),
    doctorId: doctor.id,
    locations: [...doctor.outlets, { id: ONLINE_LOCATION, name: "Online (video and phone)" }],
    hours,
    rules: ruleSet ?? DEFAULT_RULES,
    daysOff: offs.map((o) => ({ id: o.id, date: o.date.toISOString().slice(0, 10), reason: o.reason ?? "" })),
  };
}

/** Replaces one location's weekly hours for a doctor and saves the doctor's booking rules, in one transaction. */
export async function saveHours(workspaceId: number, doctorId: string, locationId: string, rows: Row[], rules: RulesDto) {
  const outletId = locationId === ONLINE_LOCATION ? null : locationId;
  await db.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.availabilityRule.deleteMany({ where: { workspaceId, doctorId, outletId } });
    if (rows.length) {
      await tx.availabilityRule.createMany({ data: rows.map((r) => ({ workspaceId, doctorId, outletId, ...r })) });
    }
    await tx.bookingRuleSet.upsert({
      where: { doctorId },
      create: { workspaceId, doctorId, ...rules },
      update: rules,
    });
  });
}

/** Adds a day off. Returns "taken" when that doctor already has the day. */
export async function addDayOff(workspaceId: number, doctorId: string, date: string, reason: string) {
  const day = new Date(`${date}T00:00:00Z`);
  const existing = await db.timeOff.findUnique({ where: { doctorId_date: { doctorId, date: day } }, select: { id: true } });
  if (existing) return "taken" as const;
  await db.timeOff.create({ data: { workspaceId, doctorId, date: day, reason: reason.trim() || null } });
  return "ok" as const;
}

/** Removes a day off. Returns false when it was not found for this doctor in this clinic. */
export async function removeDayOff(workspaceId: number, doctorId: string, id: string) {
  const result = await db.timeOff.deleteMany({ where: { id, workspaceId, doctorId } });
  return result.count > 0;
}
