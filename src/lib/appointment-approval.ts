import "server-only";
import { db } from "@/lib/db";
import { can } from "@/lib/staff-data";
import type { Permission } from "@/lib/permissions";

/**
 * Approving or declining a booking that waits for the clinic. A visit paid online must have its payment received
 * before it is approved, so the clinic never confirms a visit it has not been paid for.
 */

export type Decision = "approve" | "decline";

export type DecisionResult =
  | { ok: true; status: "CONFIRMED" | "CANCELLED"; paidOnline: boolean }
  | { ok: false; status: 400 | 403 | 404 | 409; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function decideBooking(
  viewer: { id: string; role: string; workspaceId: number; permissions: Permission[] },
  visitId: string,
  action: Decision,
): Promise<DecisionResult> {
  if (!UUID.test(visitId)) return { ok: false, status: 404, error: "This visit could not be found." };
  const visit = await db.appointment.findFirst({
    where: { id: visitId, workspaceId: viewer.workspaceId },
    select: { id: true, doctorId: true, status: true, paymentStatus: true },
  });
  if (!visit) return { ok: false, status: 404, error: "This visit could not be found." };

  const allowed =
    can(viewer, "appointments") ||
    (await db.doctorProfile.findFirst({ where: { id: visit.doctorId, membership: { id: viewer.id } }, select: { id: true } })) !== null;
  if (!allowed) {
    return { ok: false, status: 403, error: "Only the doctor for this visit, or someone with the Appointments permission, can approve or decline it." };
  }

  const paidOnline = visit.paymentStatus === "PAID";

  if (action === "approve") {
    if (visit.status === "CONFIRMED") return { ok: true, status: "CONFIRMED", paidOnline };
    if (visit.status !== "PENDING_APPROVAL") return { ok: false, status: 409, error: "This booking is no longer waiting for approval." };
    if (visit.paymentStatus === "AWAITING_PAYMENT" || visit.paymentStatus === "PROOF_SUBMITTED") {
      return { ok: false, status: 409, error: "Mark the payment received before approving this booking." };
    }
    await db.appointment.updateMany({
      where: { id: visit.id, workspaceId: viewer.workspaceId, status: "PENDING_APPROVAL" },
      data: { status: "CONFIRMED" },
    });
    return { ok: true, status: "CONFIRMED", paidOnline };
  }

  if (visit.status === "CANCELLED") return { ok: true, status: "CANCELLED", paidOnline };
  if (visit.status !== "PENDING_APPROVAL") return { ok: false, status: 409, error: "This booking is no longer waiting for approval." };
  await db.appointment.updateMany({
    where: { id: visit.id, workspaceId: viewer.workspaceId, status: "PENDING_APPROVAL" },
    data: { status: "CANCELLED", cancelledAt: new Date() },
  });
  return { ok: true, status: "CANCELLED", paidOnline };
}
