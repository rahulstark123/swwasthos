/**
 * Dates shown across the clinic app. The clinic picks one format in Settings > Clinic and every date uses it.
 * Plain functions only: safe to import from both the browser and the server.
 */
import { DATE_FORMATS } from "@/lib/profile-form";

export type DateFormat = (typeof DATE_FORMATS)[number];

export const DEFAULT_TIME_ZONE = "Asia/Kolkata";

export function isDateFormat(value: unknown): value is DateFormat {
  return typeof value === "string" && (DATE_FORMATS as readonly string[]).includes(value);
}

/** Today's date in the clinic's time zone, as YYYY-MM-DD. Use this, never a fixed date, for "today" in the UI. */
export function clinicTodayISO(timeZone: string = DEFAULT_TIME_ZONE, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", timeZone }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** A date and time in the clinic's format and time zone, e.g. "30/11/2026, 4:30 pm". */
export function formatClinicDateTime(value: Date, format: string, timeZone: string = DEFAULT_TIME_ZONE): string {
  const time = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone }).format(value);
  return `${formatClinicDate(value, format, timeZone)}, ${time}`;
}

/**
 * A date in the clinic's format, e.g. 30/11/2026. `value` is a Date (shown in the clinic's time zone) or a
 * YYYY-MM-DD day (shown as that day, whatever the time zone).
 */
export function formatClinicDate(value: Date | string, format: string, timeZone: string = DEFAULT_TIME_ZONE): string {
  const dayOnly = typeof value === "string";
  const date = dayOnly ? new Date(`${value.slice(0, 10)}T00:00:00Z`) : value;
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: dayOnly ? "UTC" : timeZone,
  }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const dd = part("day");
  const mm = part("month");
  const yyyy = part("year");
  if (format === "MM/DD/YYYY") return `${mm}/${dd}/${yyyy}`;
  if (format === "YYYY-MM-DD") return `${yyyy}-${mm}-${dd}`;
  return `${dd}/${mm}/${yyyy}`;
}
