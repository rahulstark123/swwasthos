import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor, can } from "@/lib/staff-data";
import { db } from "@/lib/db";
import { clinicVisit, setPaymentVerdict } from "@/lib/appointment-payments";
import { paymentView } from "@/lib/appointment-payment-view";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Loads the signed-in clinic member and the visit's payment. The payment is checked by anyone with the
 * Billing permission, or by the doctor the visit is with. Returns an error response when the visit cannot be checked.
 */
async function clinicPaymentFor(id: string) {
  const user = await currentUser();
  if (!user) return { error: NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE }) };
  const viewer = await viewerFor(user.id);
  if (!viewer) return { error: NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE }) };

  const visit = await clinicVisit(viewer.workspaceId, id);
  if (!visit) return { error: NextResponse.json({ error: "This visit could not be found." }, { status: 404, headers: NO_STORE }) };

  const allowed =
    can(viewer, "billing") ||
    (await db.doctorProfile.findFirst({ where: { id: visit.doctorId, membership: { id: viewer.id } }, select: { id: true } })) !== null;
  if (!allowed) {
    return { error: NextResponse.json({ error: "Only the doctor for this visit, or someone with the Billing permission, can check its payment." }, { status: 403, headers: NO_STORE }) };
  }
  return { viewer, visit, profileId: viewer.profileId ?? user.id };
}

/** GET /api/appointments/[id]/payment: the payment for a visit, with the screenshot the patient uploaded. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = await clinicPaymentFor(id);
  if ("error" in found) return found.error;
  return NextResponse.json(
    { payment: paymentView(found.visit), proof: found.visit.paymentProof, reference: found.visit.paymentReference },
    { headers: NO_STORE },
  );
}

/**
 * POST /api/appointments/[id]/payment: the clinic confirms a UPI payment ("received") or sends the screenshot back
 * ("not-received"). Body: { action }.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { action?: unknown } | null;
  if (body?.action !== "received" && body?.action !== "not-received") {
    return NextResponse.json({ error: "Choose whether the payment was received." }, { status: 400, headers: NO_STORE });
  }

  const found = await clinicPaymentFor(id);
  if ("error" in found) return found.error;

  const result = await setPaymentVerdict(found.viewer.workspaceId, id, found.profileId, body.action);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });

  const updated = await clinicVisit(found.viewer.workspaceId, id);
  return NextResponse.json({ payment: updated ? paymentView(updated) : null }, { headers: NO_STORE });
}
