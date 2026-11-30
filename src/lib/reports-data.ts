// Sample report data for UI development. Generated from a fixed seed so the server and
// browser render the same numbers. Replace with database aggregates when the backend is connected.

import { clinic, doctors, outlets } from "./mock-data";

export type DayRow = {
  date: string;
  outletId: string;
  doctorId: string;
  visits: number;
  newPatients: number;
  billed: number;
  collected: number;
  scheduled: number;
  noShows: number;
  followUpsDue: number;
  followUpsKept: number;
};

export type RangeKey = "7d" | "30d" | "13w";
export const ranges: { key: RangeKey; label: string; days: number }[] = [
  { key: "7d", label: "Last 7 days", days: 7 },
  { key: "30d", label: "Last 30 days", days: 30 },
  { key: "13w", label: "Last 13 weeks", days: 91 }, // whole weeks so every weekly bar is complete
];

const END = clinic.todayISO;
const TOTAL_DAYS = 182; // enough for the 13-week range plus the previous 13 weeks to compare against

export function shiftDate(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function dayLabel(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const profile: Record<string, { base: number; fee: number }> = {
  d1: { base: 18, fee: 600 },
  d2: { base: 10, fee: 800 },
};

// How busy each doctor is at each outlet, relative to their usual day.
const outletLoad: Record<string, number> = { o1: 1, o2: 0.6, o3: 1.3 };

export const dailyRows: DayRow[] = (() => {
  const rand = seeded(20261130);
  const rows: DayRow[] = [];
  for (let i = TOTAL_DAYS - 1; i >= 0; i--) {
    const date = shiftDate(END, -i);
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    const growth = ((TOTAL_DAYS - i) / TOTAL_DAYS) * 4; // gentle growth over six months
    for (const outlet of outlets) {
      for (const doctorId of outlet.doctorIds) {
        const p = profile[doctorId] ?? { base: 10, fee: 600 };
        if (!outlet.openDays.includes(dow)) {
          rows.push({ date, outletId: outlet.id, doctorId, visits: 0, newPatients: 0, billed: 0, collected: 0, scheduled: 0, noShows: 0, followUpsDue: 0, followUpsKept: 0 });
          continue;
        }
        const dayFactor = outlet.id === "o1" && dow === 6 ? 0.65 : 1;
        const base = p.base * (outletLoad[outlet.id] ?? 1);
        const visits = Math.max(0, Math.round(base * dayFactor + growth * (base / 18) + rand() * 6 - 3));
        const scheduled = Math.round(visits * 0.7) + Math.round(rand() * 3);
        const noShows = Math.round(scheduled * (0.05 + rand() * 0.07));
        const newPatients = Math.round(visits * (0.2 + rand() * 0.15));
        const tests = Math.round(rand() * visits * 0.25);
        const billed = visits * p.fee + tests * 350;
        const collected = Math.round((billed * (0.86 + rand() * 0.12)) / 10) * 10;
        const followUpsDue = Math.round(visits * 0.3);
        const followUpsKept = Math.round(followUpsDue * (0.62 + rand() * 0.28));
        rows.push({ date, outletId: outlet.id, doctorId, visits, newPatients, billed, collected, scheduled, noShows, followUpsDue, followUpsKept });
      }
    }
  }
  return rows;
})();

/** Rows in the window (END - offset - days, END - offset] for one outlet, optionally one doctor. */
export function selectRows(days: number, offset: number, doctorId: string, outletId: string) {
  const to = shiftDate(END, -offset);
  const from = shiftDate(to, -days);
  return dailyRows.filter(
    (r) => r.date > from && r.date <= to && r.outletId === outletId && (doctorId === "all" || r.doctorId === doctorId),
  );
}

export type Totals = Omit<DayRow, "date" | "doctorId" | "outletId">;

export function sumRows(rows: DayRow[]): Totals {
  return rows.reduce<Totals>(
    (t, r) => ({
      visits: t.visits + r.visits,
      newPatients: t.newPatients + r.newPatients,
      billed: t.billed + r.billed,
      collected: t.collected + r.collected,
      scheduled: t.scheduled + r.scheduled,
      noShows: t.noShows + r.noShows,
      followUpsDue: t.followUpsDue + r.followUpsDue,
      followUpsKept: t.followUpsKept + r.followUpsKept,
    }),
    { visits: 0, newPatients: 0, billed: 0, collected: 0, scheduled: 0, noShows: 0, followUpsDue: 0, followUpsKept: 0 },
  );
}

export type Bucket = Totals & { label: string; from: string; to: string };

/** Daily buckets up to 30 days, weekly buckets beyond that. */
export function bucketize(rows: DayRow[], days: number): Bucket[] {
  const size = days > 30 ? 7 : 1;
  const count = Math.ceil(days / size);
  const buckets: Bucket[] = [];
  for (let b = count - 1; b >= 0; b--) {
    const to = shiftDate(END, -b * size);
    const from = shiftDate(to, -size);
    const inBucket = rows.filter((r) => r.date > from && r.date <= to);
    const label = size === 1 ? dayLabel(to) : `w/e ${dayLabel(to)}`;
    buckets.push({ ...sumRows(inBucket), label, from: shiftDate(from, 1), to });
  }
  return buckets;
}

const diagnosisMix: Record<string, { label: string; code: string; share: number }[]> = {
  d1: [
    { label: "Essential hypertension", code: "I10", share: 0.22 },
    { label: "Type 2 diabetes mellitus", code: "E11.9", share: 0.18 },
    { label: "Upper respiratory infection", code: "J06.9", share: 0.15 },
    { label: "Viral infection", code: "B34.9", share: 0.11 },
    { label: "Migraine", code: "G43.9", share: 0.06 },
    { label: "Gastro-oesophageal reflux", code: "K21.9", share: 0.05 },
  ],
  d2: [
    { label: "Acne vulgaris", code: "L70.0", share: 0.34 },
    { label: "Dermatitis, unspecified", code: "L30.9", share: 0.2 },
    { label: "Dermatophytosis", code: "B35.9", share: 0.15 },
    { label: "Psoriasis vulgaris", code: "L40.0", share: 0.1 },
    { label: "Urticaria", code: "L50.9", share: 0.08 },
  ],
};

export function topDiagnoses(rows: DayRow[], limit = 6) {
  const counts = new Map<string, { label: string; code: string; count: number }>();
  for (const doc of doctors) {
    const visits = rows.filter((r) => r.doctorId === doc.id).reduce((s, r) => s + r.visits, 0);
    for (const d of diagnosisMix[doc.id] ?? []) {
      const prev = counts.get(d.code);
      counts.set(d.code, { label: d.label, code: d.code, count: (prev?.count ?? 0) + Math.round(visits * d.share) });
    }
  }
  return [...counts.values()].filter((d) => d.count > 0).sort((a, b) => b.count - a.count).slice(0, limit);
}

export const paymentMix = [
  { method: "UPI / wallet", share: 0.46 },
  { method: "Cash", share: 0.3 },
  { method: "Card", share: 0.19 },
  { method: "Bank transfer", share: 0.05 },
];

export function doctorBreakdown(days: number, outletId: string) {
  const outlet = outlets.find((o) => o.id === outletId);
  return doctors
    .filter((d) => outlet?.doctorIds.includes(d.id))
    .map((d) => ({ doctor: d, totals: sumRows(selectRows(days, 0, d.id, outletId)) }));
}

export const formatMoney = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
export const formatMoneyCompact = (n: number) =>
  n >= 100000 ? `₹${(n / 100000).toFixed(n >= 1000000 ? 0 : 1)}L` : n >= 1000 ? `₹${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `₹${Math.round(n)}`;
export const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);
