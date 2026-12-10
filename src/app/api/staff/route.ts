import { NextResponse, type NextRequest } from "next/server";
import { currentUser, currentUserStrict } from "@/lib/auth/session";
import { can, listStaff, viewerFor } from "@/lib/staff-data";
import { createStaffAccount } from "@/lib/staff-create";
import { normalisePermissions } from "@/lib/permissions";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/staff: the clinic's team, custom roles and pending invitations. Needs the Team permission. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });

  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "team")) {
    return NextResponse.json({ error: "Only people with the Team permission can see the team." }, { status: 403, headers: NO_STORE });
  }

  const data = await listStaff(viewer.workspaceId, viewer);
  return NextResponse.json(data, { headers: NO_STORE });
}

const text = (v: unknown) => (typeof v === "string" ? v : "");

/**
 * POST /api/staff: add a team member with their own login (email, phone and a first password).
 * Needs the Team permission. The access is a custom role, or the permissions sent, or the role's preset.
 */
export async function POST(request: NextRequest) {
  // Creating a login is an account change, so the session is checked with Supabase itself.
  const user = await currentUserStrict();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "team")) {
    return NextResponse.json({ error: "Only people with the Team permission can add team members." }, { status: 403, headers: NO_STORE });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the details as JSON." }, { status: 400, headers: NO_STORE });

  // The list is checked on the server; an unknown key is refused by resolveAccess with a clear message.
  const sent = Array.isArray(body.permissions) ? body.permissions.filter((p): p is string => typeof p === "string") : [];
  const customRoleId = typeof body.customRoleId === "string" && body.customRoleId ? body.customRoleId : null;
  if (!customRoleId && !normalisePermissions(sent)) {
    return NextResponse.json({ error: "Some details need fixing.", fieldErrors: { permissions: "Choose permissions from the list." } }, { status: 400, headers: NO_STORE });
  }

  const result = await createStaffAccount(viewer.workspaceId, viewer, {
    fullName: text(body.fullName),
    email: text(body.email),
    phoneCountry: text(body.phoneCountry) || "IN",
    phone: text(body.phone),
    password: text(body.password),
    role: text(body.role),
    speciality: text(body.speciality),
    department: text(body.department),
    customRoleId,
    permissions: sent,
  });
  if (!result.ok) return NextResponse.json({ error: result.error, fieldErrors: result.fieldErrors }, { status: result.status, headers: NO_STORE });
  return NextResponse.json(result.member, { status: 201, headers: NO_STORE });
}
