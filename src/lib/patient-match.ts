import "server-only";
import { db } from "@/lib/db";
import { digitsOnly } from "@/lib/patient-code";

export type BookingMatch = { id: string; fullName: string; email: string | null; phone: string | null };

/** The same message whether the code is unknown or belongs to another clinic. */
export const NO_MATCH_MESSAGE = "We could not find a record with that portal code. Check it, or ask your clinic.";

/** Finds the patient record that has this permanent portal code in this clinic. Null when there is none. */
export async function findPatientForBooking(workspaceId: number, portalCode: string): Promise<BookingMatch | null> {
  const digits = digitsOnly(portalCode);
  if (digits.length !== 8) return null;

  const patient = await db.patient.findUnique({
    where: { portalCode: digits },
    select: { id: true, workspaceId: true, fullName: true, email: true, phone: true },
  });
  if (!patient || patient.workspaceId !== workspaceId) return null;

  return { id: patient.id, fullName: patient.fullName, email: patient.email, phone: patient.phone };
}

/** The same check for a booking page address, for the public lookup. Null when the page or the code is not found. */
export async function matchPatientForSlug(slug: string, portalCode: string): Promise<BookingMatch | null> {
  const workspace = await db.workspace.findUnique({ where: { bookingSlug: slug }, select: { id: true } });
  if (!workspace) return null;
  return findPatientForBooking(workspace.id, portalCode);
}
