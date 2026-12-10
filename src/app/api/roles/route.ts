import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { createCustomRole } from "@/lib/custom-roles";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * POST /api/roles: make a custom role from a name, a description and a list of permissions.
 * Needs the Team permission, and the person may only give permissions they hold themselves.
 */
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the role as JSON." }, { status: 400, headers: NO_STORE });

  const result = await createCustomRole(viewer.workspaceId, viewer, {
    name: typeof body.name === "string" ? body.name : "",
    description: typeof body.description === "string" ? body.description : "",
    permissions: body.permissions,
  });
  if (!result.ok) return NextResponse.json({ error: result.error, fieldErrors: result.fieldErrors }, { status: result.status, headers: NO_STORE });
  return NextResponse.json(result.role, { status: 201, headers: NO_STORE });
}
