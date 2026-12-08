import "server-only";
import { db } from "@/lib/db";
import { partsIn, zonedToUtc } from "@/lib/clinic-time";
import { alertOnlineBooking } from "@/lib/notifications-data";

/**
 * A patient asks their clinic for a visit from the portal. The request is saved as a visit that waits for
 * the clinic to approve it, and the clinic is alerted, the same way an online booking that needs approval is.
 * The clinic sets the exact time when it approves.
 */

/** The preferred part of the day, as a clinic-local start time. */
export const REQUEST_SLOTS = { Morning: 10 * 60, Afternoon: 14 * 60, Evening: 18 * 60 } as const;
export type RequestSlot = keyof typeof REQUEST_SLOTS;

const REQUEST_MINUTES = 15;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export type PortalRequestInput = { doctorId: string; date: string; slot: string; reason: string };
export type PortalRequestResult = { ok: true; id: string; startsAt: string } | { ok: false; status: 400 | 404; error: string };

const bad = (error: string): PortalRequestResult => ({ ok: false, status: 400, error });

export async function requestPortalVisit(profileId: string, patientId: string, input: PortalRequestInput): Promise<PortalRequestResult> {
  const account = await db.patientAccount.findFirst({
    where: { profileId, patientId },
    select: { workspaceId: true, workspace: { select: { timeZone: true } } },
  });
  if (!account) return { ok: false, status: 404, error: "This record is not linked to your login." };
  const { workspaceId } = account;
  const timeZone = account.workspace.timeZone;

  if (!ISO_DATE.test(input.date)) return bad("Choose a day for your visit.");
  if (!(input.slot in REQUEST_SLOTS)) return bad("Choose a preferred time.");
  const slot = input.slot as RequestSlot;
  const reason = input.reason.trim();
  if (reason.length > 500) return bad("Keep the reason to 500 characters or fewer.");
  if (input.date < partsIn(new Date(), timeZone).date) return bad("Choose today or a later day.");

  const doctor = await db.doctorProfile.findFirst({
    where: { id: input.doctorId, workspaceId, membership: { status: "ACTIVE" } },
    select: { id: true },
  });
  if (!doctor) return { ok: false, status: 404, error: "That doctor is not part of this clinic." };

  const patient = await db.patient.findUnique({ where: { id: patientId }, select: { fullName: true } });
  const startsAt = zonedToUtc(input.date, REQUEST_SLOTS[slot], timeZone);
  const endsAt = new Date(startsAt.getTime() + REQUEST_MINUTES * 60_000);

  const created = await db.appointment.create({
    data: {
      workspaceId,
      doctorId: doctor.id,
      patientId,
      mode: "IN_CLINIC",
      startsAt,
      endsAt,
      status: "PENDING_APPROVAL",
      source: "PATIENT_PORTAL",
      note: reason || null,
    },
    select: { id: true },
  });

  await alertOnlineBooking({
    workspaceId,
    appointmentId: created.id,
    doctorId: doctor.id,
    requiresApproval: true,
    guestName: patient?.fullName ?? "A patient",
    startsAt,
    timeZone,
  });

  return { ok: true, id: created.id, startsAt: startsAt.toISOString() };
}
