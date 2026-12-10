import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { can, createInvitation, viewerFor } from "@/lib/staff-data";
import { INVITABLE_ROLES, type StaffRole } from "@/lib/staff-types";
import { resolveAccess } from "@/lib/staff-access";

const NO_STORE = { "Cache-Control": "no-store" };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** POST /api/staff/invitations: invite a team member with a role, a custom role or a permission list. Needs the Team permission. */
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });

  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "team")) return NextResponse.json({ error: "Only people with the Team permission can invite people." }, { status: 403, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the invitation as JSON." }, { status: 400, headers: NO_STORE });

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const department = typeof body.department === "string" ? body.department.trim() : "";
  const role = typeof body.role === "string" ? body.role : "";
  const customRoleId = typeof body.customRoleId === "string" && body.customRoleId ? body.customRoleId : null;
  const sent = Array.isArray(body.permissions) ? body.permissions.filter((p): p is string => typeof p === "string") : undefined;

  const fieldErrors: Record<string, string> = {};
  if (!EMAIL.test(email) || email.length > 254) fieldErrors.email = "Enter a valid work email.";
  if (fullName.length > 80) fieldErrors.fullName = "Use 80 characters or fewer.";
  if (department.length > 60) fieldErrors.department = "Use 60 characters or fewer.";
  if (!INVITABLE_ROLES.includes(role as StaffRole)) fieldErrors.role = "Choose a role.";
  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json({ error: "Some details need fixing.", fieldErrors }, { status: 400, headers: NO_STORE });
  }

  const access = await resolveAccess(viewer.workspaceId, viewer, role, { customRoleId, permissions: sent });
  if (!access.ok) return NextResponse.json({ error: access.error, fieldErrors: access.fieldErrors }, { status: access.status, headers: NO_STORE });

  const invitation = await createInvitation(viewer.workspaceId, {
    email,
    fullName: fullName || null,
    role: role as StaffRole,
    department: department || null,
    permissions: access.permissions,
    customRoleId: access.customRoleId,
  });
  return NextResponse.json({ ...invitation, expiresAt: invitation.expiresAt.toISOString() }, { status: 201, headers: NO_STORE });
}
