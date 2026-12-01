import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { canManageTeam, viewerFor } from "@/lib/staff-data";
import { createService, listServices } from "@/lib/services-data";
import type { PaymentMode, VideoProviderKey, VisitModeKey } from "@/lib/services-shared";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/booking-types: the clinic's services, the clinicians who can provide them, and its locations. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  return NextResponse.json(await listServices(viewer.workspaceId, canManageTeam(viewer.role)), { headers: NO_STORE });
}

const text = (v: unknown) => (typeof v === "string" ? v : "");
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** POST /api/booking-types: create a service. Owners and administrators only. */
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!canManageTeam(viewer.role)) {
    return NextResponse.json({ error: "Only the clinic owner or an administrator can add services." }, { status: 403, headers: NO_STORE });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the service as JSON." }, { status: 400, headers: NO_STORE });

  const video = text(body.videoProvider);
  const result = await createService(viewer.workspaceId, {
    name: text(body.name),
    description: text(body.description),
    providerId: text(body.providerId),
    durationMin: Number(body.durationMin),
    price: Number(body.price),
    modes: list(body.modes) as VisitModeKey[],
    outletIds: list(body.outletIds),
    requiresApproval: body.requiresApproval === true,
    paymentMode: body.paymentMode === "ONLINE" ? "ONLINE" : ("AT_CLINIC" as PaymentMode),
    videoProvider: video === "BUILT_IN" || video === "GOOGLE_MEET" || video === "ZOHO_MEETING" ? (video as VideoProviderKey) : null,
  });
  if (!result.ok) return NextResponse.json({ error: result.error, fieldErrors: result.fieldErrors }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ id: result.id }, { status: 201, headers: NO_STORE });
}
