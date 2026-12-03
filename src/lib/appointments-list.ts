import "server-only";
import { db } from "@/lib/db";
import { clinicToday, doctorsFor } from "@/lib/availability-data";
import { clockLabel, partsIn, zonedToUtc } from "@/lib/clinic-time";
import { displayPhone } from "@/lib/phone";
import type { BookingSource, BookingStatus, VisitMode } from "@/lib/booking-data";
import { paymentView, type PaymentView } from "@/lib/appointment-payment-view";

/**
 * Appointments for the calendar: one Monday to Sunday week, in the clinic's own time zone. Online
 * bookings from the public page and front-desk bookings both come from the same table.
 */

const STATUS: Record<string, BookingStatus> = {
  PENDING_APPROVAL: "pending",
  CONFIRMED: "confirmed",
  CHECKED_IN: "checked-in",
  COMPLETED: "completed",
  NO_SHOW: "no-show",
  CANCELLED: "cancelled",
};
const SOURCE: Record<string, BookingSource> = { ONLINE: "online", FRONT_DESK: "front-desk", PATIENT_PORTAL: "patient-portal" };
const MODE: Record<string, VisitMode> = { IN_CLINIC: "in-clinic", VIDEO: "video", PHONE: "phone" };
const ISO = /^\d{4}-\d{2}-\d{2}$/;

const shift = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
/** The Monday of the week that contains iso. */
const mondayOf = (iso: string) => shift(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));

export type CalendarAppointment = {
  id: string;
  date: string;
  time: string;
  durationMin: number;
  doctorId: string;
  doctorName: string;
  /** "online" for video and phone visits, otherwise the outlet id. */
  locationId: string;
  locationName: string;
  mode: VisitMode;
  typeName: string | null;
  patientId: string | null;
  patientName: string;
  /** Formatted for display, for example "+91 98765 43210". Empty when none is on file. */
  patientPhone: string;
  patientEmail: string;
  source: BookingSource;
  status: BookingStatus;
  note: string | null;
  /** Online payment for a visit booked with "pay online". Null when the visit is paid at the clinic. */
  payment: PaymentView | null;
};

export async function calendarFor(workspaceId: number, requestedDate: string | null) {
  const ws = await db.workspace.findUnique({ where: { id: workspaceId }, select: { timeZone: true } });
  const timeZone = ws?.timeZone ?? "Asia/Kolkata";
  const today = await clinicToday(workspaceId);
  const anchor = requestedDate && ISO.test(requestedDate) ? requestedDate : today;
  const from = mondayOf(anchor);
  const to = shift(from, 6);

  const [rows, doctors] = await Promise.all([
    db.appointment.findMany({
      where: { workspaceId, startsAt: { gte: zonedToUtc(from, 0, timeZone), lt: zonedToUtc(shift(to, 1), 0, timeZone) } },
      orderBy: { startsAt: "asc" },
      select: {
        id: true,
        startsAt: true,
        endsAt: true,
        doctorId: true,
        outletId: true,
        mode: true,
        status: true,
        source: true,
        note: true,
        guestName: true,
        guestEmail: true,
        guestPhone: true,
        patientId: true,
        paymentStatus: true,
        paymentMethod: true,
        paymentAmount: true,
        paymentCurrency: true,
        paymentReference: true,
        razorpayPaymentId: true,
        paymentProofAt: true,
        paymentReceivedAt: true,
        outlet: { select: { name: true, branch: true } },
        bookingType: { select: { name: true } },
        patient: { select: { fullName: true, phone: true, email: true } },
      },
    }),
    doctorsFor(workspaceId),
  ]);
  const doctorNames = new Map(doctors.map((d) => [d.id, d.name]));

  const appointments: CalendarAppointment[] = rows.map((r) => {
    const start = partsIn(r.startsAt, timeZone);
    return {
      id: r.id,
      date: start.date,
      time: clockLabel(start.minutes),
      durationMin: Math.round((r.endsAt.getTime() - r.startsAt.getTime()) / 60000),
      doctorId: r.doctorId,
      doctorName: doctorNames.get(r.doctorId) ?? "Doctor",
      locationId: r.outletId ?? "online",
      locationName: r.outlet ? `${r.outlet.name}, ${r.outlet.branch}` : "Online",
      mode: MODE[r.mode] ?? "in-clinic",
      typeName: r.bookingType?.name ?? null,
      patientId: r.patientId,
      patientName: r.patient?.fullName ?? r.guestName ?? "Patient",
      patientPhone: displayPhone(r.guestPhone ?? r.patient?.phone ?? null),
      patientEmail: r.guestEmail ?? r.patient?.email ?? "",
      source: SOURCE[r.source] ?? "front-desk",
      status: STATUS[r.status] ?? "confirmed",
      note: r.note,
      payment: paymentView(r),
    };
  });

  return {
    today,
    from,
    to,
    appointments,
    doctors: doctors.map((d) => ({ id: d.id, name: d.name, outletIds: d.outlets.map((o) => o.id) })),
  };
}
