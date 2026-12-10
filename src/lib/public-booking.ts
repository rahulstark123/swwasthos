import "server-only";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { emailError } from "@/lib/auth/validation";
import { DEFAULT_COUNTRY, isCountry, phoneError, toE164 } from "@/lib/phone";
import { addDaysISO, slotsFor, toMinutes, toTime, type Availability, type BookingRules, type BookingType, type VisitMode } from "@/lib/booking-data";
import { ONLINE_LOCATION, type PublicBookingPage, type PublicBusyTime, type PublicPaymentStart } from "@/lib/public-booking-types";
import { partsIn, zonedToUtc } from "@/lib/clinic-time";
import { alertOnlineBooking } from "@/lib/notifications-data";
import { razorpayStatus } from "@/lib/razorpay-account";
import { hashPaymentToken, newPaymentToken, paymentHoldCutoff } from "@/lib/appointment-payments";
import { NO_MATCH_MESSAGE, findPatientForBooking } from "@/lib/patient-match";
import { addToCommunity } from "@/lib/community";

/** How many days ahead the public page loads. A doctor's own rules can allow fewer. */
const WINDOW_DAYS = 120;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^\d{2}:\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type DbMode = "IN_CLINIC" | "VIDEO" | "PHONE";
const toUiMode = (m: DbMode): VisitMode => (m === "IN_CLINIC" ? "in-clinic" : m === "VIDEO" ? "video" : "phone");
const toDbMode = (m: VisitMode): DbMode => (m === "in-clinic" ? "IN_CLINIC" : m === "video" ? "VIDEO" : "PHONE");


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
        // A visit still waiting for payment gives its time back once the hold has run out.
        NOT: { paymentStatus: "AWAITING_PAYMENT", createdAt: { lt: paymentHoldCutoff() } },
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

type ServiceRow = {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  modes: DbMode[];
  doctorId: string;
  price: unknown;
  requiresApproval: boolean;
  active: boolean;
  paymentMode: "AT_CLINIC" | "ONLINE";
  acceptsRazorpay: boolean;
  acceptsUpi: boolean;
  upiId: string | null;
  upiQr: string | null;
};

/** The ways a service paid online can be paid right now. Null for a service paid at the clinic. */
function onlinePaymentFor(t: ServiceRow, razorpayConnected: boolean): { razorpay: boolean; upi: boolean } | null {
  if (t.paymentMode !== "ONLINE") return null;
  return { razorpay: t.acceptsRazorpay && razorpayConnected, upi: t.acceptsUpi && Boolean(t.upiId || t.upiQr) };
}

function toBookingType(t: ServiceRow, outletIds: string[], razorpayConnected: boolean): BookingType {
  const onlinePayment = onlinePaymentFor(t, razorpayConnected);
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
    ...(onlinePayment ? { onlinePayment } : {}),
  };
}

/** Everything the public booking page needs for one clinic, or null if the address is not in use. */
export async function getPublicBookingPage(slug: string): Promise<PublicBookingPage | null> {
  const workspace = await db.workspace.findUnique({ where: { bookingSlug: slug }, select: { id: true, name: true, timeZone: true, currency: true, dateFormat: true } });
  if (!workspace) return null;

  const now = partsIn(new Date(), workspace.timeZone);
  const [outletRows, doctorRows, typeRows, schedule, razorpay] = await Promise.all([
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
    razorpayStatus(workspace.id),
  ]);

  const activeOutlets = new Set(outletRows.map((o) => o.id));
  return {
    slug,
    clinicName: workspace.name,
    timeZone: workspace.timeZone,
    currency: workspace.currency,
    dateFormat: workspace.dateFormat,
    now,
    doctors: doctorRows.map((d) => ({ id: d.id, name: d.membership.profile.fullName, speciality: d.speciality })),
    outlets: outletRows.map((o) => ({ id: o.id, name: o.name, branch: o.branch, address: o.address, hours: o.hoursLabel ?? "" })),
    // A paid-online service with no way to pay right now is not offered, so nobody books it and then gets stuck.
    bookingTypes: typeRows
      .filter((t) => {
        const online = onlinePaymentFor(t, razorpay.connected);
        return !online || online.razorpay || online.upi;
      })
      .map((t) => toBookingType(t, t.outlets.map((o) => o.outletId).filter((id) => activeOutlets.has(id)), razorpay.connected)),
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
  phoneCountry: string;
  note: string;
  consent: boolean;
  /** A returning patient's permanent portal code. It is checked again on the server before the visit is linked. */
  portalCode?: string;
};

export type PublicBookingResult =
  | { ok: true; id: string; status: "CONFIRMED" | "PENDING_APPROVAL"; payment: PublicPaymentStart | null }
  | { ok: false; status: 400 | 404 | 409; error: string; fieldErrors?: Record<string, string> };

/**
 * The patient record a signed-in patient books into, in this clinic. Their linked record whose email matches
 * the booking, otherwise their first linked record. Null when the login is not linked to a record here.
 */
async function linkedPatientFor(profileId: string, workspaceId: number, email: string): Promise<string | null> {
  const links = await db.patientAccount.findMany({
    where: { profileId, workspaceId },
    select: { patientId: true, patient: { select: { email: true } } },
    orderBy: { createdAt: "asc" },
  });
  if (links.length === 0) return null;
  const same = links.find((l) => l.patient.email?.toLowerCase() === email.toLowerCase());
  return (same ?? links[0]).patientId;
}

/**
 * Saves a visit booked on the public page. The slot is checked again inside the transaction, so
 * two patients cannot take the same time. Nothing is sent to the patient from here.
 */
export async function bookPublicSlot(slug: string, input: PublicBookingInput, viewerProfileId: string | null = null): Promise<PublicBookingResult> {
  const workspace = await db.workspace.findUnique({ where: { bookingSlug: slug }, select: { id: true, timeZone: true, currency: true } });
  if (!workspace) return { ok: false, status: 404, error: "This booking page does not exist." };

  const fieldErrors: Record<string, string> = {};
  const name = input.name.trim();
  if (!name) fieldErrors.name = "Enter your full name.";
  else if (name.length > 100) fieldErrors.name = "Use 100 characters or fewer.";
  const email = input.email.trim();
  const emailProblem = emailError(email);
  if (emailProblem) fieldErrors.email = emailProblem;
  const phone = input.phone.trim();
  const country = isCountry(input.phoneCountry) ? input.phoneCountry : DEFAULT_COUNTRY;
  if (!phone) {
    fieldErrors.phone = input.mode === "phone" ? "Enter a phone number so the doctor can call you." : "Enter your phone number.";
  } else {
    const phoneProblem = phoneError(country, phone);
    if (phoneProblem) fieldErrors.phone = phoneProblem;
  }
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

  const razorpayConnected = (await razorpayStatus(workspace.id)).connected;
  const type = toBookingType(row, outletIds, razorpayConnected);
  const online = onlinePaymentFor(row, razorpayConnected);
  if (online && !online.razorpay && !online.upi) {
    return { ok: false, status: 400, error: "Online payment is not set up for this service yet. Choose another service or contact the clinic." };
  }
  // A visit paid online gets a token for the patient's browser; only its hash is saved.
  const paymentToken = online ? newPaymentToken() : null;
  // A returning patient who gave their portal code is checked again here, and linked to that record.
  let verifiedPatientId: string | null = null;
  if (input.portalCode?.trim()) {
    const match = await findPatientForBooking(workspace.id, input.portalCode);
    if (!match) return { ok: false, status: 400, error: "Check the highlighted details.", fieldErrors: { portalCode: NO_MATCH_MESSAGE } };
    verifiedPatientId = match.id;
  }
  // A patient signed in to their own login books into their own record, so the visit shows in their portal.
  const linkedPatientId = (viewerProfileId ? await linkedPatientFor(viewerProfileId, workspace.id, email) : null) ?? verifiedPatientId;
  const timeZone = workspace.timeZone;
  const booked = await db.$transaction(async (tx) => {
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
        patientId: linkedPatientId,
        mode: toDbMode(input.mode),
        startsAt,
        endsAt,
        status: type.requiresApproval ? "PENDING_APPROVAL" : "CONFIRMED",
        source: "ONLINE",
        guestName: name,
        guestEmail: email.toLowerCase(),
        guestPhone: phone ? toE164(country, phone) : null,
        note: note || null,
        consentAt: new Date(),
        paymentStatus: online ? "AWAITING_PAYMENT" : "NOT_REQUIRED",
        paymentAmount: online ? row.price : null,
        paymentCurrency: online ? workspace.currency : null,
        paymentTokenHash: paymentToken ? hashPaymentToken(paymentToken) : null,
      },
      select: { id: true, status: true },
    });
    return { ok: true, id: created.id, status: created.status as "CONFIRMED" | "PENDING_APPROVAL", startsAt, paymentToken } as const;
  });

  if (!booked.ok) return booked;
  // A patient linked to their record is added to the clinic community. Guests with no record are not added.
  if (linkedPatientId) await addToCommunity(workspace.id, linkedPatientId);
  await alertOnlineBooking({
    workspaceId: workspace.id,
    appointmentId: booked.id,
    doctorId: type.doctorId,
    requiresApproval: booked.status === "PENDING_APPROVAL",
    guestName: name,
    startsAt: booked.startsAt,
    timeZone,
  });

  const payment: PublicPaymentStart | null =
    online && booked.paymentToken
      ? {
          token: booked.paymentToken,
          amount: Number(row.price),
          currency: workspace.currency,
          razorpay: online.razorpay,
          upi: online.upi ? { id: row.upiId, qr: row.upiQr } : null,
        }
      : null;
  return { ok: true, id: booked.id, status: booked.status, payment };
}

/**
 * What search engines need for a clinic's booking page: its name, branches and services. A small,
 * cached read, separate from the full page (which also loads every free time).
 */
export const getBookingSeo = cache(async (slug: string) => {
  const workspace = await db.workspace.findUnique({
    where: { bookingSlug: slug },
    select: {
      name: true,
      currency: true,
      dateFormat: true,
      outlets: { where: { archivedAt: null }, orderBy: { createdAt: "asc" }, select: { name: true, branch: true, address: true, hoursLabel: true } },
      bookingTypes: { where: { active: true }, orderBy: { createdAt: "asc" }, select: { name: true, description: true, price: true, modes: true }, take: 20 },
      doctorProfiles: { where: { membership: { status: "ACTIVE" } }, select: { speciality: true } },
    },
  });
  if (!workspace) return null;
  return {
    clinicName: workspace.name,
    currency: workspace.currency,
    dateFormat: workspace.dateFormat,
    outlets: workspace.outlets,
    services: workspace.bookingTypes.map((t) => ({ name: t.name, description: t.description ?? "", price: Number(t.price), video: t.modes.includes("VIDEO") })),
    specialities: [...new Set(workspace.doctorProfiles.map((d) => d.speciality).filter((s): s is string => Boolean(s)))],
  };
});
