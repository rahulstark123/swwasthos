// Online booking: booking types, availability, rules and the slot engine.
// Sample data for UI development. With the backend these become database tables, and
// slot generation runs on the server so two patients can never take the same slot.

import { clinic, doctors, outlets } from "./mock-data";
import { formatClinicDate } from "./date-format";

export type VisitMode = "in-clinic" | "video" | "phone";
/** Where a doctor is available: an outlet id, or "online" for video and phone visits. */
export type LocationId = string;

export const ONLINE: LocationId = "online";
export const CLINIC_SLUG = "sanjeevani";

export type BookingType = {
  id: string;
  name: string;
  description: string;
  durationMin: number;
  modes: VisitMode[];
  doctorId: string;
  outletIds: string[]; // where in-clinic visits of this type can happen
  price: number;
  requiresApproval: boolean; // clinic confirms before the slot is final
  active: boolean;
  /** Set for a service paid online when booking: which ways the patient can pay right now. */
  onlinePayment?: { razorpay: boolean; upi: boolean };
};

export const bookingTypes: BookingType[] = [
  {
    id: "bt1",
    name: "New consultation",
    description: "First visit for a new health concern.",
    durationMin: 15,
    modes: ["in-clinic", "video"],
    doctorId: "d1",
    outletIds: ["o1", "o2"],
    price: 600,
    requiresApproval: false,
    active: true,
  },
  {
    id: "bt2",
    name: "Follow-up visit",
    description: "Review after a previous visit, test results or a medicine change.",
    durationMin: 10,
    modes: ["in-clinic", "video", "phone"],
    doctorId: "d1",
    outletIds: ["o1", "o2"],
    price: 400,
    requiresApproval: false,
    active: true,
  },
  {
    id: "bt3",
    name: "Skin consultation",
    description: "Acne, rashes, hair and skin concerns.",
    durationMin: 20,
    modes: ["in-clinic", "video"],
    doctorId: "d2",
    outletIds: ["o1", "o3"],
    price: 800,
    requiresApproval: false,
    active: true,
  },
  {
    id: "bt4",
    name: "Skin procedure",
    description: "Peels and minor procedures, after a consultation.",
    durationMin: 45,
    modes: ["in-clinic"],
    doctorId: "d2",
    outletIds: ["o3"],
    price: 1500,
    requiresApproval: true,
    active: true,
  },
];

export type TimeRange = { start: string; end: string }; // "HH:MM", clinic local time
export type Weekly = Record<number, TimeRange[]>; // 0 = Sunday … 6 = Saturday

export type Availability = { doctorId: string; locationId: LocationId; weekly: Weekly };

const days = (list: number[], ranges: TimeRange[]): Weekly => Object.fromEntries(list.map((d) => [d, ranges]));

export const availability: Availability[] = [
  { doctorId: "d1", locationId: "o1", weekly: days([1, 2, 3, 4, 5, 6], [{ start: "09:00", end: "13:00" }]) },
  { doctorId: "d1", locationId: "o2", weekly: days([1, 2, 3, 4, 5], [{ start: "17:00", end: "21:00" }]) },
  { doctorId: "d1", locationId: ONLINE, weekly: days([1, 2, 3, 4, 5], [{ start: "14:00", end: "16:00" }]) },
  { doctorId: "d2", locationId: "o1", weekly: days([1, 3, 5], [{ start: "09:00", end: "12:00" }]) },
  { doctorId: "d2", locationId: "o3", weekly: days([0, 6], [{ start: "10:00", end: "14:00" }]) },
  { doctorId: "d2", locationId: ONLINE, weekly: days([2, 4], [{ start: "15:00", end: "17:00" }]) },
];

export type BookingRules = { minNoticeHours: number; maxDaysAhead: number; bufferMin: number };

export const bookingRules: Record<string, BookingRules> = {
  d1: { minNoticeHours: 2, maxDaysAhead: 30, bufferMin: 5 },
  d2: { minNoticeHours: 12, maxDaysAhead: 60, bufferMin: 10 },
};

export type DayOff = { doctorId: string; date: string; reason: string };

export const daysOff: DayOff[] = [
  { doctorId: "d1", date: "2026-12-07", reason: "Medical conference" },
  { doctorId: "d2", date: "2026-12-12", reason: "Leave" },
];

export type BookingStatus = "confirmed" | "pending" | "checked-in" | "completed" | "no-show" | "cancelled";
export type BookingSource = "online" | "front-desk" | "patient-portal";

export type Booking = {
  id: string;
  date: string;
  time: string;
  durationMin: number;
  doctorId: string;
  locationId: LocationId;
  mode: VisitMode;
  typeId: string;
  patientName: string;
  patientEmail: string;
  source: BookingSource;
  status: BookingStatus;
  note?: string;
};

export const bookings: Booking[] = [
  { id: "b1", date: "2026-11-30", time: "09:00", durationMin: 15, doctorId: "d1", locationId: "o1", mode: "in-clinic", typeId: "bt1", patientName: "Rahul Verma", patientEmail: "rahul.verma@example.com", source: "front-desk", status: "completed" },
  { id: "b2", date: "2026-11-30", time: "09:40", durationMin: 10, doctorId: "d1", locationId: "o1", mode: "in-clinic", typeId: "bt2", patientName: "Aarav Patel", patientEmail: "aarav.patel@example.com", source: "patient-portal", status: "checked-in" },
  { id: "b3", date: "2026-11-30", time: "10:20", durationMin: 15, doctorId: "d1", locationId: "o1", mode: "in-clinic", typeId: "bt1", patientName: "Lena Fischer", patientEmail: "lena.fischer@example.com", source: "online", status: "no-show" },
  { id: "b4", date: "2026-11-30", time: "11:30", durationMin: 10, doctorId: "d1", locationId: "o1", mode: "in-clinic", typeId: "bt2", patientName: "Aarav Patel", patientEmail: "aarav.patel@example.com", source: "patient-portal", status: "confirmed", note: "Follow-up: blood pressure" },
  { id: "b5", date: "2026-11-30", time: "12:00", durationMin: 15, doctorId: "d1", locationId: "o1", mode: "in-clinic", typeId: "bt1", patientName: "Omar Haddad", patientEmail: "omar.haddad@example.com", source: "online", status: "confirmed" },
  { id: "b6", date: "2026-11-30", time: "10:00", durationMin: 20, doctorId: "d2", locationId: "o1", mode: "in-clinic", typeId: "bt3", patientName: "Meena Joshi", patientEmail: "meena.joshi@example.com", source: "front-desk", status: "checked-in" },
  { id: "b7", date: "2026-11-30", time: "14:30", durationMin: 10, doctorId: "d1", locationId: ONLINE, mode: "video", typeId: "bt2", patientName: "Sunita Verma", patientEmail: "sunita.verma@example.com", source: "online", status: "confirmed" },
  { id: "b8", date: "2026-11-30", time: "15:00", durationMin: 10, doctorId: "d1", locationId: ONLINE, mode: "phone", typeId: "bt2", patientName: "Imran Khan", patientEmail: "imran.khan@example.com", source: "front-desk", status: "confirmed" },
  { id: "b9", date: "2026-11-30", time: "17:30", durationMin: 15, doctorId: "d1", locationId: "o2", mode: "in-clinic", typeId: "bt1", patientName: "Grace Okafor", patientEmail: "grace.okafor@example.com", source: "online", status: "confirmed" },
  { id: "b10", date: "2026-11-30", time: "18:15", durationMin: 10, doctorId: "d1", locationId: "o2", mode: "in-clinic", typeId: "bt2", patientName: "Priya Nair", patientEmail: "priya.nair@example.com", source: "online", status: "pending" },
  { id: "b11", date: "2026-12-01", time: "09:20", durationMin: 15, doctorId: "d1", locationId: "o1", mode: "in-clinic", typeId: "bt1", patientName: "Daniel Costa", patientEmail: "daniel.costa@example.com", source: "online", status: "confirmed" },
  { id: "b12", date: "2026-12-01", time: "15:20", durationMin: 20, doctorId: "d2", locationId: ONLINE, mode: "video", typeId: "bt3", patientName: "Meena Joshi", patientEmail: "meena.joshi@example.com", source: "patient-portal", status: "confirmed" },
  { id: "b13", date: "2026-12-02", time: "10:00", durationMin: 15, doctorId: "d1", locationId: "o1", mode: "in-clinic", typeId: "bt1", patientName: "Hana Sato", patientEmail: "hana.sato@example.com", source: "online", status: "confirmed" },
  { id: "b14", date: "2026-12-05", time: "11:00", durationMin: 45, doctorId: "d2", locationId: "o3", mode: "in-clinic", typeId: "bt4", patientName: "Meena Joshi", patientEmail: "meena.joshi@example.com", source: "online", status: "pending" },
];

// ---------- helpers ----------

/** Fixed "now" for sample data so server and browser agree. Real slots will use the server clock. */
export const MOCK_NOW = { date: clinic.todayISO, minutes: 10 * 60 + 30 };

export const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
export const toTime = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export function addDaysISO(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const weekdayOf = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();
const diffDays = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);

export function formatTime12(t: string) {
  const m = toMinutes(t);
  const h = Math.floor(m / 60);
  return `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "Monday, 30/11/2026", in the clinic's date format. */
export function dayLabelLong(iso: string, format: string) {
  const weekday = new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
  return `${weekday}, ${formatClinicDate(iso, format)}`;
}

export const locationName = (id: LocationId) => {
  if (id === ONLINE) return "Online";
  const o = outlets.find((x) => x.id === id);
  return o ? `${o.name}, ${o.branch}` : "Unknown location";
};

export const doctorName = (id: string) => doctors.find((d) => d.id === id)?.name ?? "Doctor";

/** Locations where a booking type can happen in a given mode, limited to where the doctor has hours. */
export function locationsFor(type: BookingType, mode: VisitMode, avail: Availability[] = availability): LocationId[] {
  const candidates = mode === "in-clinic" ? type.outletIds : [ONLINE];
  return candidates.filter((loc) => avail.some((a) => a.doctorId === type.doctorId && a.locationId === loc));
}

/**
 * Bookable start times for one booking type, location and date.
 * Respects weekly hours, days off, minimum notice, booking window, buffer time,
 * and the doctor's bookings at every location (no double-booking across outlets or online).
 */
export function slotsFor(params: {
  type: BookingType;
  locationId: LocationId;
  date: string;
  taken?: Pick<Booking, "doctorId" | "date" | "time" | "durationMin" | "status">[];
  avail?: Availability[];
  rules?: Record<string, BookingRules>;
  off?: Pick<DayOff, "doctorId" | "date">[];
  /** The clinic's current date and minutes past midnight. Defaults to the sample clock. */
  now?: { date: string; minutes: number };
}): string[] {
  const { type, locationId, date, taken = bookings, avail = availability, rules = bookingRules, off = daysOff, now = MOCK_NOW } = params;
  const rule = rules[type.doctorId] ?? { minNoticeHours: 2, maxDaysAhead: 30, bufferMin: 5 };
  const ahead = diffDays(now.date, date);
  if (ahead < 0 || ahead > rule.maxDaysAhead) return [];
  if (off.some((o) => o.doctorId === type.doctorId && o.date === date)) return [];

  const schedule = avail.find((a) => a.doctorId === type.doctorId && a.locationId === locationId);
  const ranges = schedule?.weekly[weekdayOf(date)] ?? [];
  const busy = taken
    .filter((b) => b.doctorId === type.doctorId && b.date === date && b.status !== "cancelled")
    .map((b) => [toMinutes(b.time), toMinutes(b.time) + b.durationMin + rule.bufferMin] as const);

  const earliest = ahead === 0 ? now.minutes + rule.minNoticeHours * 60 : -1;
  const step = Math.ceil((type.durationMin + rule.bufferMin) / 5) * 5;
  const out: string[] = [];
  for (const r of ranges) {
    for (let t = toMinutes(r.start); t + type.durationMin <= toMinutes(r.end); t += step) {
      if (t < earliest) continue;
      const end = t + type.durationMin + rule.bufferMin;
      if (busy.some(([s, e]) => t < e && end > s)) continue;
      out.push(toTime(t));
    }
  }
  return out;
}

/** Builds an .ics calendar file so patients can add the visit to any calendar app. */
export function icsFor(b: { title: string; date: string; time: string; durationMin: number; location: string; description: string }) {
  const stamp = (iso: string, min: number) => `${iso.replace(/-/g, "")}T${toTime(min).replace(":", "")}00`;
  const start = toMinutes(b.time);
  const esc = (s: string) => s.replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Rasim Labs//Health Booking//EN",
    "BEGIN:VEVENT",
    `UID:${b.date}-${b.time}-${Math.abs(b.title.length * 7919)}@swwasth`,
    `DTSTART:${stamp(b.date, start)}`,
    `DTEND:${stamp(b.date, start + b.durationMin)}`,
    `SUMMARY:${esc(b.title)}`,
    `LOCATION:${esc(b.location)}`,
    `DESCRIPTION:${esc(b.description)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
