/**
 * Dates and times in a clinic's own time zone. A clinic's "today" is its local date, not the server's.
 * Pure functions, so the server and tests can both use them.
 */

/** The clinic's date (YYYY-MM-DD) and minutes past midnight for an instant. */
export function partsIn(date: Date, timeZone: string): { date: string; minutes: number } {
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
export function zonedToUtc(date: string, minutes: number, timeZone: string): Date {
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

/** "HH:MM" for minutes past midnight. */
export function clockLabel(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
