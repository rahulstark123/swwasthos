import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { canManageTeam, setMemberStatus, viewerFor } from "@/lib/staff-data";
import { removeStaffMember, updateStaffMember } from "@/lib/staff-edit";

const NO_STORE = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const text = (v: unknown) => (typeof v === "string" ? v : "");

/** Shared checks for the team-member routes: signed in, has a clinic, and is an owner or administrator. */
async function managerFor(): Promise<{ response: NextResponse } | { viewer: NonNullable<Awaited<ReturnType<typeof viewerFor>>> }> {
  const user = await currentUser();
  if (!user) return { response: NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE }) };
  const viewer = await viewerFor(user.id);
  if (!viewer) return { response: NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE }) };
  if (!canManageTeam(viewer.role)) {
    return { response: NextResponse.json({ error: "Only the clinic owner or an administrator can change team members." }, { status: 403, headers: NO_STORE }) };
  }
  return { viewer };
}

/**
 * PUT /api/staff/[id]: change a team member's name, phone, role, department and speciality. The email and
 * password are not changed here. Owners and administrators only.
 */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "That team member could not be found." }, { status: 404, headers: NO_STORE });
  const guard = await managerFor();
  if ("response" in guard) return guard.response;
  const { viewer } = guard;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the details as JSON." }, { status: 400, headers: NO_STORE });

  const result = await updateStaffMember(viewer.workspaceId, { id: viewer.id, role: viewer.role }, id, {
    fullName: text(body.fullName),
    phoneCountry: text(body.phoneCountry) || "IN",
    phone: text(body.phone),
    role: text(body.role),
    speciality: text(body.speciality),
    department: text(body.department),
  });
  if (!result.ok) return NextResponse.json({ error: result.error, fieldErrors: result.fieldErrors }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

/**
 * DELETE /api/staff/[id]: remove a team member from the clinic. Their sign-in login is kept. Refused for
 * the clinic owner, and for anyone with visits, bills or notes on record. Owners and administrators only.
 */
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "That team member could not be found." }, { status: 404, headers: NO_STORE });
  const guard = await managerFor();
  if ("response" in guard) return guard.response;
  const { viewer } = guard;

  const result = await removeStaffMember(viewer.workspaceId, { id: viewer.id, role: viewer.role }, id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

/**
 * PATCH /api/staff/[id]: activate or deactivate a team member.
 * Body: { "status": "ACTIVE" | "INACTIVE" }. Owners and administrators only. Nobody changes their own
 * status, and only an owner can change an owner.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  if (!UUID.test(id)) return NextResponse.json({ error: "That team member could not be found." }, { status: 404, headers: NO_STORE });

  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!canManageTeam(viewer.role)) return NextResponse.json({ error: "Only the clinic owner or an administrator can change team members." }, { status: 403, headers: NO_STORE });
  if (id === viewer.id) return NextResponse.json({ error: "You cannot change your own access." }, { status: 403, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as { status?: unknown } | null;
  if (body?.status !== "ACTIVE" && body?.status !== "INACTIVE") {
    return NextResponse.json({ error: "Status must be ACTIVE or INACTIVE." }, { status: 400, headers: NO_STORE });
  }

  try {
    const updated = await setMemberStatus(viewer.workspaceId, id, body.status);
    if (!updated) return NextResponse.json({ error: "That team member could not be found." }, { status: 404, headers: NO_STORE });
    return NextResponse.json(updated, { headers: NO_STORE });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not change the status." }, { status: 409, headers: NO_STORE });
  }
}
