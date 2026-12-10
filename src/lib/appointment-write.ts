import "server-only";
import { db } from "@/lib/db";
import { createPatient, findPatientByContact, type PatientRef } from "@/lib/patient-write";
import { patientRoom } from "@/lib/billing/capacity";
import { addToCommunity } from "@/lib/community";

export type BookingInput = {
  doctorId: string; // DoctorProfile id
  outletId: string | null;
  bookingTypeId: string | null;
  mode: "IN_CLINIC" | "VIDEO" | "PHONE";
  startsAt: Date;
  durationMin: number;
  guestName: string;
  guestPhone: string | null; // E.164
  guestEmail: string | null;
  isNewPatient: boolean;
  patientId: string | null; // an existing patient the front desk picked
  note: string | null;
  source: "FRONT_DESK" | "ONLINE";
};

export type BookingResult =
  | { ok: true; appointmentId: string; patient: (PatientRef & { created: boolean }) | null }
  | { ok: false; status: number; error: string };

/**
 * Books an appointment in the clinic's workspace.
 *
 * Patient handling:
 * - An existing patient picked by the front desk is linked.
 * - A booking marked "new patient" creates the patient record straight away, so it appears in the
 *   Patients list. If someone with the same phone or email already exists, that record is linked
 *   instead of making a duplicate.
 * - A returning patient who is not on file stays a guest on the appointment, with no record created.
 */
export async function bookAppointment(workspaceId: number, input: BookingInput): Promise<BookingResult> {
  const endsAt = new Date(input.startsAt.getTime() + input.durationMin * 60_000);

  const doctor = await db.doctorProfile.findFirst({ where: { id: input.doctorId, workspaceId }, select: { id: true } });
  if (!doctor) return { ok: false, status: 404, error: "That doctor is not part of this clinic." };

  if (input.outletId) {
    const outlet = await db.outlet.findFirst({ where: { id: input.outletId, workspaceId }, select: { id: true } });
    if (!outlet) return { ok: false, status: 404, error: "That location is not part of this clinic." };
  }
  if (input.bookingTypeId) {
    const type = await db.bookingType.findFirst({ where: { id: input.bookingTypeId, workspaceId }, select: { id: true } });
    if (!type) return { ok: false, status: 404, error: "That appointment type is not part of this clinic." };
  }

  // A doctor cannot be booked twice at the same time.
  const clash = await db.appointment.findFirst({
    where: {
      workspaceId,
      doctorId: input.doctorId,
      status: { in: ["PENDING_APPROVAL", "CONFIRMED", "CHECKED_IN"] },
      startsAt: { lt: endsAt },
      endsAt: { gt: input.startsAt },
    },
    select: { id: true },
  });
  if (clash) return { ok: false, status: 409, error: "The doctor already has an appointment at that time. Choose another time." };

  let patient: (PatientRef & { created: boolean }) | null = null;

  if (input.patientId) {
    const existing = await db.patient.findFirst({
      where: { id: input.patientId, workspaceId },
      select: { id: true, mrn: true, fullName: true },
    });
    if (!existing) return { ok: false, status: 404, error: "That patient is not part of this clinic." };
    patient = { ...existing, created: false };
  } else {
    const matched = await findPatientByContact(workspaceId, input.guestPhone, input.guestEmail);
    if (matched) {
      patient = { ...matched, created: false };
    } else if (input.isNewPatient) {
      const room = await patientRoom(workspaceId);
      if (room.left !== null && room.left <= 0) return { ok: false, status: 409, error: room.message };
      const created = await createPatient({
        workspaceId,
        fullName: input.guestName,
        dateOfBirth: null,
        sex: "UNKNOWN",
        phone: input.guestPhone,
        email: input.guestEmail,
        bloodGroup: null,
        emergency: null,
        allergies: [],
        conditions: [],
      });
      patient = { ...created, created: true };
    }
  }

  const appointment = await db.appointment.create({
    data: {
      workspaceId,
      doctorId: input.doctorId,
      outletId: input.outletId,
      bookingTypeId: input.bookingTypeId,
      patientId: patient?.id ?? null,
      guestName: input.guestName,
      guestPhone: input.guestPhone,
      guestEmail: input.guestEmail,
      mode: input.mode,
      startsAt: input.startsAt,
      endsAt,
      source: input.source,
      note: input.note,
    },
    select: { id: true },
  });

  // A patient who books is added to the clinic community, so they receive its updates.
  if (patient) await addToCommunity(workspaceId, patient.id);
  return { ok: true, appointmentId: appointment.id, patient };
}
