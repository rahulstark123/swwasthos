import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { canManageTeam, viewerFor } from "@/lib/staff-data";
import { setOutletArchived, updateOutlet } from "@/lib/outlet-data";
import { parseOutletInput, validateOutlet } from "@/lib/outlet-form";

const NO_STORE = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * PATCH /api/outlets/[id]: edit a location, or archive / restore it with { "archived": true | false }.
 * Owners and administrators only.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  if (!UUID.test(id)) return NextResponse.json({ error: "That location could not be found." }, { status: 404, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!canManageTeam(viewer.role)) return NextResponse.json({ error: "Only the clinic owner or an administrator can change locations." }, { status: 403, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the change as JSON." }, { status: 400, headers: NO_STORE });

  if (typeof body.archived === "boolean") {
    const result = await setOutletArchived(viewer.workspaceId, id, body.archived);
    if (result === "not-found") return NextResponse.json({ error: "That location could not be found." }, { status: 404, headers: NO_STORE });
    if (result === "last-active") {
      return NextResponse.json({ error: "This is your only active location. Add another location before archiving it." }, { status: 409, headers: NO_STORE });
    }
    return NextResponse.json(result, { headers: NO_STORE });
  }

  const input = parseOutletInput(body);
  const fieldErrors = validateOutlet(input);
  if (Object.keys(fieldErrors).length > 0) return NextResponse.json({ error: "Some details need fixing.", fieldErrors }, { status: 400, headers: NO_STORE });

  const updated = await updateOutlet(viewer.workspaceId, id, input);
  if (!updated) return NextResponse.json({ error: "That location could not be found." }, { status: 404, headers: NO_STORE });
  return NextResponse.json(updated, { headers: NO_STORE });
}
