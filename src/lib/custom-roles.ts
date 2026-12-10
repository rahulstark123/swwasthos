import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { ALL_PERMISSIONS, normalisePermissions, type Permission } from "@/lib/permissions";
import { can, type Viewer } from "@/lib/staff-data";
import type { CustomRoleRow } from "@/lib/staff-types";
import { CUSTOM_ROLE_DESCRIPTION_MAX, CUSTOM_ROLE_NAME_MAX } from "@/lib/custom-role-limits";

export type CustomRoleInput = { name: string; description: string; permissions: unknown };

export type CustomRoleResult =
  | { ok: true; role: CustomRoleRow }
  | { ok: false; status: 400 | 403 | 404 | 409; error: string; fieldErrors?: Record<string, string> };


function checkInput(viewer: Viewer, input: CustomRoleInput): { ok: true; name: string; description: string | null; permissions: Permission[] } | Extract<CustomRoleResult, { ok: false }> {
  const name = input.name.trim().replace(/\s+/g, " ");
  const description = input.description.trim();
  const fieldErrors: Record<string, string> = {};
  if (name.length < 2) fieldErrors.name = "Give the role a name of at least 2 letters.";
  else if (name.length > CUSTOM_ROLE_NAME_MAX) fieldErrors.name = `Use ${CUSTOM_ROLE_NAME_MAX} characters or fewer.`;
  if (description.length > CUSTOM_ROLE_DESCRIPTION_MAX) fieldErrors.description = `Use ${CUSTOM_ROLE_DESCRIPTION_MAX} characters or fewer.`;

  const permissions = normalisePermissions(input.permissions);
  if (!permissions) fieldErrors.permissions = "Choose permissions from the list.";
  else if (permissions.length === 0) fieldErrors.permissions = "Choose at least one permission.";

  if (Object.keys(fieldErrors).length > 0) return { ok: false, status: 400, error: "Some details need fixing.", fieldErrors };
  const granted = permissions as Permission[];
  if (granted.some((p) => !can(viewer, p))) {
    return { ok: false, status: 403, error: "You can only give permissions you have yourself." };
  }
  return { ok: true, name, description: description || null, permissions: granted };
}

function rowFrom(role: { id: string; name: string; description: string | null; permissions: string[] }, memberCount: number): CustomRoleRow {
  return {
    id: role.id,
    name: role.name,
    description: role.description,
    permissions: ALL_PERMISSIONS.filter((p) => role.permissions.includes(p)),
    memberCount,
  };
}

/** Creates a custom role. Needs the Team permission, and the viewer must hold every permission they give. */
export async function createCustomRole(workspaceId: number, viewer: Viewer, input: CustomRoleInput): Promise<CustomRoleResult> {
  if (!can(viewer, "team")) return { ok: false, status: 403, error: "You need the Team permission to make custom roles." };
  const checked = checkInput(viewer, input);
  if (!checked.ok) return checked;

  try {
    const role = await db.customRole.create({
      data: { workspaceId, name: checked.name, description: checked.description, permissions: checked.permissions },
      select: { id: true, name: true, description: true, permissions: true },
    });
    return { ok: true, role: rowFrom(role, 0) };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { ok: false, status: 409, error: "A role with this name already exists.", fieldErrors: { name: "Another role has this name." } };
    }
    throw err;
  }
}

/**
 * Changes a custom role. The new permissions go to everyone who has the role, straight away. The viewer must
 * hold the role's current permissions as well as the new ones, so they cannot shrink access beyond their own.
 */
export async function updateCustomRole(workspaceId: number, viewer: Viewer, id: string, input: CustomRoleInput): Promise<CustomRoleResult> {
  if (!can(viewer, "team")) return { ok: false, status: 403, error: "You need the Team permission to change custom roles." };
  const existing = await db.customRole.findFirst({ where: { id, workspaceId }, select: { id: true, permissions: true } });
  if (!existing) return { ok: false, status: 404, error: "That custom role could not be found." };
  const current = ALL_PERMISSIONS.filter((p) => existing.permissions.includes(p));
  if (current.some((p) => !can(viewer, p))) {
    return { ok: false, status: 403, error: "You can only change a role that holds permissions you have yourself." };
  }

  const checked = checkInput(viewer, input);
  if (!checked.ok) return checked;

  try {
    const role = await db.$transaction(async (tx) => {
      const updated = await tx.customRole.update({
        where: { id },
        data: { name: checked.name, description: checked.description, permissions: checked.permissions },
        select: { id: true, name: true, description: true, permissions: true, _count: { select: { memberships: true } } },
      });
      await tx.membership.updateMany({ where: { customRoleId: id }, data: { permissions: checked.permissions } });
      await tx.invitation.updateMany({ where: { customRoleId: id }, data: { permissions: checked.permissions } });
      return updated;
    });
    return { ok: true, role: rowFrom(role, role._count.memberships) };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { ok: false, status: 409, error: "A role with this name already exists.", fieldErrors: { name: "Another role has this name." } };
    }
    throw err;
  }
}

/**
 * Deletes a custom role. People who had it keep their current permissions, as personal ones: the link to the
 * role is removed, not the access.
 */
export async function deleteCustomRole(workspaceId: number, viewer: Viewer, id: string): Promise<CustomRoleResult | { ok: true }> {
  if (!can(viewer, "team")) return { ok: false, status: 403, error: "You need the Team permission to delete custom roles." };
  const existing = await db.customRole.findFirst({ where: { id, workspaceId }, select: { id: true, permissions: true } });
  if (!existing) return { ok: false, status: 404, error: "That custom role could not be found." };
  const current = ALL_PERMISSIONS.filter((p) => existing.permissions.includes(p));
  if (current.some((p) => !can(viewer, p))) {
    return { ok: false, status: 403, error: "You can only delete a role that holds permissions you have yourself." };
  }
  await db.customRole.delete({ where: { id } });
  return { ok: true };
}
