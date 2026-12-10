import "server-only";
import { db } from "@/lib/db";
import { ROLE_LABELS, type WorkspaceBranch, type WorkspaceResponse } from "@/lib/workspace-types";
import { effectivePermissions, navFor } from "@/lib/permissions";
import { accessFor, subscriptionRowFrom } from "@/lib/billing/access";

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
  const permissions = effectivePermissions(membership.role, membership.permissions);
  // The branches and the subscription do not depend on each other, so they are read together.
  const [outlets, subscription] = await Promise.all([
    ALL_BRANCH_ROLES.includes(membership.role)
      ? db.outlet.findMany({
          where: { workspaceId: workspace.id, archivedAt: null },
          orderBy: { createdAt: "asc" },
        })
      : Promise.resolve(membership.outlets.map((link) => link.outlet).filter((o) => o.archivedAt === null)),
    db.subscription.findUnique({
      where: { workspaceId: workspace.id },
      select: { plan: true, status: true, currentPeriodEnd: true },
    }),
  ]);

  const branches: WorkspaceBranch[] = outlets.map((o) => ({
    id: o.id,
    name: o.name,
    branch: o.branch,
    address: o.address,
    hoursLabel: o.hoursLabel,
    openDays: o.openDays,
    countryCode: o.countryCode,
  }));

  const access = accessFor({ subscription: subscriptionRowFrom(subscription), createdAt: workspace.createdAt, now: new Date() });

  return {
    access: { state: access.state, label: access.label, daysLeft: access.daysLeft, endsOn: access.endsOn },
    profile: {
      id: membership.profile.id,
      name: membership.profile.fullName,
      email: membership.profile.email ?? "",
      initials: initialsOf(membership.profile.fullName),
      role: membership.role,
      roleLabel: ROLE_LABELS[membership.role] ?? membership.role,
      permissions,
      department: membership.department,
    },
    workspace: {
      id: workspace.id,
      name: workspace.name,
      facilityType: workspace.facilityType,
      timeZone: workspace.timeZone,
      currency: workspace.currency,
      dateFormat: workspace.dateFormat,
      bookingSlug: workspace.bookingSlug,
    },
    branches,
    nav: navFor(permissions),
  };
}
