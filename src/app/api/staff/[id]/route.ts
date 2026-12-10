import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { can, viewerFor, type Viewer } from "@/lib/staff-data";
import { changeMemberStatus, removeStaffMember, updateStaffMember } from "@/lib/staff-edit";

const NO_STORE = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const text = (v: unknown) => (typeof v === "string" ? v : "");

/** Shared checks for the team-member routes: signed in, has a clinic, and has the Team permission. */
async function managerFor(): Promise<{ response: NextResponse } | { viewer: Viewer }> {
  const user = await currentUser();
  if (!user) return { response: NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE }) };
  const viewer = await viewerFor(user.id);
  if (!viewer) return { response: NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE }) };
  if (!can(viewer, "team")) {
    return { response: NextResponse.json({ error: "Only people with the Team permission can change team members." }, { status: 403, headers: NO_STORE }) };
  }
  return { viewer };
}

/**
 * PUT /api/staff/[id]: change a team member's name, phone, role, department, speciality and access.
 * Access is a custom role (customRoleId) or a list of permissions. The email and password are not changed here.
 */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "That team member could not be found." }, { status: 404, headers: NO_STORE });
  const guard = await managerFor();
  if ("response" in guard) return guard.response;
  const { viewer } = guard;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the details as JSON." }, { status: 400, headers: NO_STORE });

  const result = await updateStaffMember(viewer.workspaceId, viewer, id, {
    fullName: text(body.fullName),
    phoneCountry: text(body.phoneCountry) || "IN",
    phone: text(body.phone),
    role: text(body.role),
    speciality: text(body.speciality),
    department: text(body.department),
    customRoleId: typeof body.customRoleId === "string" && body.customRoleId ? body.customRoleId : null,
    permissions: Array.isArray(body.permissions) ? body.permissions.filter((p): p is string => typeof p === "string") : [],
  });
  if (!result.ok) return NextResponse.json({ error: result.error, fieldErrors: result.fieldErrors }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

/**
 * DELETE /api/staff/[id]: remove a team member from the clinic. Their sign-in login is kept. Refused for
 * the clinic owner, and for anyone with visits, bills or notes on record. Needs the Team permission.
 */
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "That team member could not be found." }, { status: 404, headers: NO_STORE });
  const guard = await managerFor();
  if ("response" in guard) return guard.response;
  const { viewer } = guard;

  const result = await removeStaffMember(viewer.workspaceId, viewer, id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

/**
 * PATCH /api/staff/[id]: activate or deactivate a team member.
 * Body: { "status": "ACTIVE" | "INACTIVE" }. Needs the Team permission. Nobody changes their own status.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "That team member could not be found." }, { status: 404, headers: NO_STORE });
  const guard = await managerFor();
  if ("response" in guard) return guard.response;
  const { viewer } = guard;

  const body = (await request.json().catch(() => null)) as { status?: unknown } | null;
  if (body?.status !== "ACTIVE" && body?.status !== "INACTIVE") {
    return NextResponse.json({ error: "Status must be ACTIVE or INACTIVE." }, { status: 400, headers: NO_STORE });
  }

  try {
    const outcome = await changeMemberStatus(viewer.workspaceId, viewer, id, body.status);
    if (!outcome.ok) return NextResponse.json({ error: outcome.error }, { status: outcome.status, headers: NO_STORE });
    if (!outcome.updated) return NextResponse.json({ error: "That team member could not be found." }, { status: 404, headers: NO_STORE });
    return NextResponse.json(outcome.updated, { headers: NO_STORE });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not change the status." }, { status: 409, headers: NO_STORE });
  }
}
