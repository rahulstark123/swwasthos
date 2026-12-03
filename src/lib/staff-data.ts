import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/workspace-types";
import { INVITABLE_ROLES, type StaffMemberRow, type StaffResponse, type StaffRole, type StaffStatus } from "@/lib/staff-types";

/** Who is asking, and in which clinic. Null if they have no active clinic membership. */
export async function viewerFor(profileId: string) {
  const membership = await db.membership.findFirst({
    where: { profileId, status: "ACTIVE" },
    select: { id: true, workspaceId: true, role: true, profileId: true },
  });
  return membership;
}

/** Owners and administrators manage the team. Everyone else cannot see the staff list. */
export function canManageTeam(role: string) {
  return role === "OWNER" || role === "ADMIN";
}

export async function listStaff(workspaceId: number, viewer: { id: string; role: string; profileId: string }): Promise<StaffResponse> {
  const memberships = await db.membership.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "asc" },
    include: {
      profile: { select: { fullName: true, email: true, phone: true } },
      doctor: { select: { speciality: true } },
      outlets: { include: { outlet: { select: { name: true, branch: true } } } },
    },
  });

  const invitations = await db.invitation.findMany({
    where: { workspaceId, acceptedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });

  const manager = canManageTeam(viewer.role);
  const members: StaffMemberRow[] = memberships.map((m) => {
    const isYou = m.profileId === viewer.profileId;
    // Owners can be changed only by owners. Nobody changes their own status here.
    const targetIsOwner = m.role === "OWNER";
    const canChange = manager && !isYou && (!targetIsOwner || viewer.role === "OWNER");
    return {
      id: m.id,
      name: m.profile.fullName,
      email: m.profile.email,
      role: m.role,
      roleLabel: ROLE_LABELS[m.role] ?? m.role,
      department: m.department,
      speciality: m.doctor?.speciality ?? null,
      status: m.status,
      branches: m.outlets.map((link) => `${link.outlet.name} · ${link.outlet.branch}`),
      phone: m.profile.phone,
      joinedAt: m.createdAt.toISOString(),
      isYou,
      canChange,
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
    canManage: manager,
  };
}

export type InviteInput = { email: string; fullName: string | null; role: StaffRole; department: string | null };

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
