import "server-only";
import { db } from "@/lib/db";
import { ROLE_LABELS, navFor, type WorkspaceBranch, type WorkspaceResponse } from "@/lib/workspace-types";

/** Owners and administrators work across every branch of the clinic. Other staff see their own branches. */
const ALL_BRANCH_ROLES = ["OWNER", "ADMIN"];

function initialsOf(name: string) {
  const parts = name.split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((p) => p.charAt(0).toUpperCase()).join("");
  return letters || "?";
}

/** The workspace data for one signed-in person, or null when they have no active clinic membership. */
export async function getWorkspaceForUser(profileId: string): Promise<WorkspaceResponse | null> {
  const membership = await db.membership.findFirst({
    where: { profileId, status: "ACTIVE" },
    include: {
      profile: true,
      workspace: true,
      outlets: { include: { outlet: true } },
    },
  });
  if (!membership) return null;

  const workspace = membership.workspace;
  const outlets = ALL_BRANCH_ROLES.includes(membership.role)
    ? await db.outlet.findMany({
        where: { workspaceId: workspace.id, archivedAt: null },
        orderBy: { createdAt: "asc" },
      })
    : membership.outlets.map((link) => link.outlet).filter((o) => o.archivedAt === null);

  const branches: WorkspaceBranch[] = outlets.map((o) => ({
    id: o.id,
    name: o.name,
    branch: o.branch,
    address: o.address,
    hoursLabel: o.hoursLabel,
    openDays: o.openDays,
    countryCode: o.countryCode,
  }));

  return {
    profile: {
      id: membership.profile.id,
      name: membership.profile.fullName,
      email: membership.profile.email,
      initials: initialsOf(membership.profile.fullName),
      role: membership.role,
      roleLabel: ROLE_LABELS[membership.role] ?? membership.role,
      department: membership.department,
    },
    workspace: {
      id: workspace.id,
      name: workspace.name,
      facilityType: workspace.facilityType,
      timeZone: workspace.timeZone,
      currency: workspace.currency,
      bookingSlug: workspace.bookingSlug,
    },
    branches,
    nav: navFor(membership.role),
  };
}
