import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/workspace-types";
import { ALL_PERMISSIONS, LOCKED_ROLES, effectivePermissions, presetsFrom, type BasicRolePresets, type Permission } from "@/lib/permissions";
import { INVITABLE_ROLES, type CustomRoleRow, type StaffMemberRow, type StaffResponse, type StaffRole, type StaffStatus } from "@/lib/staff-types";

/** Who is asking, in which clinic, and what they may do there. `id` is their membership id. */
export type Viewer = {
  id: string;
  workspaceId: number;
  role: string;
  profileId: string;
  permissions: Permission[];
};

/** The signed-in person's membership in their clinic, with what they may do. Null if they have none. */
export async function viewerFor(profileId: string): Promise<Viewer | null> {
  const membership = await db.membership.findFirst({
    where: { profileId, status: "ACTIVE" },
    select: { id: true, workspaceId: true, role: true, profileId: true, permissions: true },
  });
  if (!membership) return null;
  return {
    id: membership.id,
    workspaceId: membership.workspaceId,
    role: membership.role,
    profileId: membership.profileId,
    permissions: effectivePermissions(membership.role, membership.permissions),
  };
}

/** The clinic owner or an administrator. Used only for the few actions no permission should cover alone. */
export function isOwnerOrAdministrator(role: string): boolean {
  return (LOCKED_ROLES as readonly string[]).includes(role);
}

/** Whether the viewer holds a permission. Owners and administrators hold all of them. */
export function can(viewer: Pick<Viewer, "role" | "permissions">, permission: Permission): boolean {
  if ((LOCKED_ROLES as readonly string[]).includes(viewer.role)) return true;
  return viewer.permissions.includes(permission);
}

/**
 * Whether the viewer may change this team member's role, custom role, permissions or status. Needs the Team
 * permission, never on their own record. Owners can change anyone else. Administrators can change everyone
 * except the owner. Other people with the Team permission cannot change owners or administrators.
 */
export function canEditMember(viewer: Viewer, target: { role: string; profileId: string }): boolean {
  if (!can(viewer, "team")) return false;
  if (viewer.profileId === target.profileId) return false;
  if (target.role === "OWNER") return viewer.role === "OWNER";
  if (target.role === "ADMIN") return viewer.role === "OWNER" || viewer.role === "ADMIN";
  return true;
}

/** What the doctor and receptionist roles start with in this clinic, including any changes the owner made. */
export async function basicRolePresets(workspaceId: number): Promise<BasicRolePresets> {
  const workspace = await db.workspace.findUnique({ where: { id: workspaceId }, select: { basicRolePermissions: true } });
  return presetsFrom(workspace?.basicRolePermissions);
}

export async function listStaff(workspaceId: number, viewer: Viewer): Promise<StaffResponse> {
  const manager = can(viewer, "team");
  const [memberships, invitations, customRoles, basicRoles] = await Promise.all([
    db.membership.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "asc" },
      include: {
        profile: { select: { fullName: true, email: true, phone: true } },
        doctor: { select: { speciality: true } },
        outlets: { include: { outlet: { select: { name: true, branch: true } } } },
        customRole: { select: { name: true } },
      },
    }),
    db.invitation.findMany({
      where: { workspaceId, acceptedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    }),
    db.customRole.findMany({
      where: { workspaceId },
      orderBy: { name: "asc" },
      include: { _count: { select: { memberships: true } } },
    }),
    basicRolePresets(workspaceId),
  ]);

  const members: StaffMemberRow[] = memberships.map((m) => {
    const isYou = m.profileId === viewer.profileId;
    const locked = (LOCKED_ROLES as readonly string[]).includes(m.role);
    return {
      id: m.id,
      name: m.profile.fullName,
      email: m.profile.email ?? "",
      role: m.role,
      roleLabel: ROLE_LABELS[m.role] ?? m.role,
      department: m.department,
      speciality: m.doctor?.speciality ?? null,
      status: m.status,
      branches: m.outlets.map((link) => `${link.outlet.name} · ${link.outlet.branch}`),
      phone: m.profile.phone,
      joinedAt: m.createdAt.toISOString(),
      isYou,
      canChange: canEditMember(viewer, { role: m.role, profileId: m.profileId }),
      permissions: effectivePermissions(m.role, m.permissions),
      customRoleId: m.customRoleId,
      customRoleName: m.customRole?.name ?? null,
      accessLocked: locked,
      canEditAccess: canEditMember(viewer, { role: m.role, profileId: m.profileId }),
    };
  });

  return {
    members,
    invitations: manager
      ? invitations.map((i) => ({
          id: i.id,
          name: i.fullName,
          email: i.email,
          role: i.role,
          roleLabel: ROLE_LABELS[i.role] ?? i.role,
          department: i.department,
          expiresAt: i.expiresAt.toISOString(),
        }))
      : [],
    customRoles: manager
      ? customRoles.map(
          (r): CustomRoleRow => ({
            id: r.id,
            name: r.name,
            description: r.description,
            permissions: ALL_PERMISSIONS.filter((p) => r.permissions.includes(p)),
            memberCount: r._count.memberships,
          }),
        )
      : [],
    basicRoles,
    canManage: manager,
  };
}

export type InviteInput = {
  email: string;
  fullName: string | null;
  role: StaffRole;
  department: string | null;
  permissions: Permission[];
  customRoleId: string | null;
};

/**
 * Records an invitation with a hashed one-time token. The email is not sent yet (email delivery is not
 * connected). The token is not returned, because nothing can use it until acceptance is built.
 */
export async function createInvitation(workspaceId: number, input: InviteInput) {
  if (!INVITABLE_ROLES.includes(input.role)) throw new Error("That role cannot be invited.");
  const token = randomBytes(24).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return db.invitation.create({
    data: {
      workspaceId,
      email: input.email,
      fullName: input.fullName,
      role: input.role,
      department: input.department,
      permissions: input.permissions,
      customRoleId: input.customRoleId,
      outletIds: [],
      tokenHash,
      expiresAt,
    },
    select: { id: true, email: true, expiresAt: true },
  });
}

/** Activates or deactivates a team member. Returns null if the person is not in this clinic. */
export async function setMemberStatus(workspaceId: number, membershipId: string, status: "ACTIVE" | "INACTIVE") {
  const target = await db.membership.findFirst({
    where: { id: membershipId, workspaceId },
    select: { id: true, status: true },
  });
  if (!target) return null;
  if (target.status === "INVITED") throw new Error("Invited people are activated when they accept the invite.");
  return db.membership.update({
    where: { id: target.id },
    data: { status: status as StaffStatus },
    select: { id: true, status: true },
  });
}
