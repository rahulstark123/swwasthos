import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { canManageTeam, viewerFor } from "@/lib/staff-data";
import { createOutlet, listOutlets } from "@/lib/outlet-data";
import { parseOutletInput, validateOutlet } from "@/lib/outlet-form";
import { locationRoom } from "@/lib/billing/capacity";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/outlets: the clinic's locations. Everyone in the clinic can read them. */
export async function GET(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });

  const includeArchived = request.nextUrl.searchParams.get("archived") === "1";
  const outlets = await listOutlets(viewer.workspaceId, includeArchived);
  return NextResponse.json({ outlets, canManage: canManageTeam(viewer.role) }, { headers: NO_STORE });
}

/** POST /api/outlets: add a location. Owners and administrators only. */
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!canManageTeam(viewer.role)) return NextResponse.json({ error: "Only the clinic owner or an administrator can change locations." }, { status: 403, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the location as JSON." }, { status: 400, headers: NO_STORE });

  const input = parseOutletInput(body);
  const fieldErrors = validateOutlet(input);
  if (Object.keys(fieldErrors).length > 0) return NextResponse.json({ error: "Some details need fixing.", fieldErrors }, { status: 400, headers: NO_STORE });

  const room = await locationRoom(viewer.workspaceId);
  if (room.left !== null && room.left <= 0) return NextResponse.json({ error: room.message }, { status: 409, headers: NO_STORE });

  const outlet = await createOutlet(viewer.workspaceId, input);
  return NextResponse.json(outlet, { status: 201, headers: NO_STORE });
}
