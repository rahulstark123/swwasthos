/**
 * Opening hours for a location: each weekday has zero, one or two sessions, such as 09:00–13:00
 * and 17:00–20:00. Shared by the browser and the server. Times are 24-hour "HH:mm" strings.
 */

export type TimeRange = { from: string; to: string };

/** Keys are weekday numbers as strings, 0 = Sunday … 6 = Saturday. Days with no sessions are closed. */
export type OpeningHours = Record<string, TimeRange[]>;

/** Monday first, the order people read a week in. */
export const WEEK: { n: number; name: string; short: string }[] = [
  { n: 1, name: "Monday", short: "Mon" },
  { n: 2, name: "Tuesday", short: "Tue" },
  { n: 3, name: "Wednesday", short: "Wed" },
  { n: 4, name: "Thursday", short: "Thu" },
  { n: 5, name: "Friday", short: "Fri" },
  { n: 6, name: "Saturday", short: "Sat" },
  { n: 0, name: "Sunday", short: "Sun" },
];

export const MAX_SESSIONS_PER_DAY = 2;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const DEFAULT_SESSION: TimeRange = { from: "09:00", to: "18:00" };

function minutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

/** Weekdays that have at least one session, in week order (Monday first). */
export function openDaysOf(hours: OpeningHours): number[] {
  return WEEK.filter((d) => (hours[String(d.n)] ?? []).length > 0).map((d) => d.n);
}

/** Starting hours for days that are open, e.g. when editing a location saved before timetables existed. */
export function defaultHours(openDays: number[]): OpeningHours {
  const hours: OpeningHours = {};
  for (const n of openDays) hours[String(n)] = [{ ...DEFAULT_SESSION }];
  return hours;
}

/** Returns the first problem found, or undefined when every open day has valid sessions. */
export function hoursError(hours: OpeningHours): string | undefined {
  if (openDaysOf(hours).length === 0) return "Choose at least one day the location is open.";
  for (const d of WEEK) {
    const sessions = hours[String(d.n)] ?? [];
    if (sessions.length > MAX_SESSIONS_PER_DAY) return `${d.name} can have up to ${MAX_SESSIONS_PER_DAY} sessions.`;
    const ordered = [...sessions].sort((a, b) => minutes(a.from) - minutes(b.from));
    for (const s of ordered) {
      if (!TIME.test(s.from) || !TIME.test(s.to)) return `Set a start and end time for ${d.name}.`;
      if (minutes(s.from) >= minutes(s.to)) return `On ${d.name}, the end time must be after the start time.`;
    }
    for (let i = 1; i < ordered.length; i++) {
      if (minutes(ordered[i].from) < minutes(ordered[i - 1].to)) return `The sessions on ${d.name} overlap.`;
    }
  }
  return undefined;
}

/**
 * A short line for the booking page and reports, e.g. "Mon–Sat 09:00–18:00" or
 * "Mon 09:00–13:00, 17:00–20:00; Tue–Fri 09:00–18:00". Days with the same sessions are grouped.
 */
export function summarizeHours(hours: OpeningHours): string {
  const groups: { days: string[]; text: string }[] = [];
  for (const d of WEEK) {
    const sessions = [...(hours[String(d.n)] ?? [])].sort((a, b) => minutes(a.from) - minutes(b.from));
    if (sessions.length === 0) continue;
    const text = sessions.map((s) => `${s.from}–${s.to}`).join(", ");
    const last = groups[groups.length - 1];
    if (last && last.text === text) last.days.push(d.short);
    else groups.push({ days: [d.short], text });
  }
  return groups
    .map((g) => {
      const days = g.days.length > 2 ? `${g.days[0]}–${g.days[g.days.length - 1]}` : g.days.join(", ");
      return `${days} ${g.text}`;
    })
    .join("; ");
}
