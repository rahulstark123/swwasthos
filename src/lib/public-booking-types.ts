/**
 * What the public booking page receives from the server. Shared by the server loader and the
 * browser, so it holds no patient details: only busy times and day-off dates, never names or reasons.
 */
import type { Availability, BookingRules, BookingType, VisitMode } from "./booking-data";

/** The location value for video and phone visits. Same value as ONLINE in booking-data. */
export const ONLINE_LOCATION = "online";

export type PublicDoctor = { id: string; name: string; speciality: string };
export type PublicOutlet = { id: string; name: string; branch: string; address: string; hours: string };
/** A booked stretch of a doctor's day. Carries no patient details. */
export type PublicBusyTime = { doctorId: string; date: string; time: string; durationMin: number; status: "confirmed" };
export type PublicDayOff = { doctorId: string; date: string };

/**
 * Returned once a visit paid online is booked. The token lets this browser pay for that visit and upload the
 * screenshot; it is not kept on the server in readable form.
 */
export type PublicPaymentStart = {
  token: string;
  amount: number;
  currency: string;
  razorpay: boolean;
  upi: { id: string | null; qr: string | null } | null;
};

export type PublicBookingPage = {
  slug: string;
  clinicName: string;
  /** The clinic's currency (ISO code). Every price on the page uses it. */
  currency: string;
  /** The clinic's date format (for example DD/MM/YYYY). Every date on the page uses it. */
  dateFormat: string;
  timeZone: string;
  /** The clinic's current date (YYYY-MM-DD) and minutes past midnight, in the clinic's time zone. */
  now: { date: string; minutes: number };
  doctors: PublicDoctor[];
  outlets: PublicOutlet[];
  bookingTypes: BookingType[];
  availability: Availability[];
  rules: Record<string, BookingRules>;
  daysOff: PublicDayOff[];
  busy: PublicBusyTime[];
};

export type { VisitMode };
