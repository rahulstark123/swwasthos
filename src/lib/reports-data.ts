/**
 * Reports: the shapes and helpers shared by the server (which counts from clinic records) and the reports
 * screen. No sample data: every number comes from /api/reports.
 */

export type ReportTotals = {
  visits: number;
  newPatients: number;
  billed: number;
  collected: number;
  scheduled: number;
  noShows: number;
  followUpsDue: number;
  followUpsKept: number;
};

export type ReportBucket = ReportTotals & { label: string; from: string; to: string };

export type ReportsResponse = {
  /** The clinic's date today, YYYY-MM-DD. The ranges end on this day. */
  today: string;
  days: number;
  doctors: { id: string; name: string; speciality: string }[];
  cur: ReportTotals;
  prev: ReportTotals;
  /** Daily buckets up to 30 days, weekly buckets beyond that. Oldest first. */
  buckets: ReportBucket[];
  /** Money received in the range, by payment method, largest first. */
  payments: { method: string; label: string; amount: number }[];
  diagnoses: { label: string; code: string; count: number }[];
  doctorTable: { id: string; name: string; speciality: string; totals: ReportTotals }[];
  /** True when one doctor is chosen: invoices are not linked to doctors, so money covers the whole outlet. */
  moneyIsOutletWide: boolean;
};

export type RangeKey = "7d" | "30d" | "13w";
export const ranges: { key: RangeKey; label: string; days: number }[] = [
  { key: "7d", label: "Last 7 days", days: 7 },
  { key: "30d", label: "Last 30 days", days: 30 },
  { key: "13w", label: "Last 13 weeks", days: 91 }, // whole weeks so every weekly bar is complete
];
export const RANGE_DAYS = ranges.map((r) => r.days);

export function emptyTotals(): ReportTotals {
  return { visits: 0, newPatients: 0, billed: 0, collected: 0, scheduled: 0, noShows: 0, followUpsDue: 0, followUpsKept: 0 };
}

export function shiftDate(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function dayLabel(iso: string) {
  if (!iso) return "";
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

export const formatMoney = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
export const formatMoneyCompact = (n: number) =>
  n >= 100000 ? `₹${(n / 100000).toFixed(n >= 1000000 ? 0 : 1)}L` : n >= 1000 ? `₹${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `₹${Math.round(n)}`;
export const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);
