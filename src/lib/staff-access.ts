import "server-only";
import { db } from "@/lib/db";
import { ALL_PERMISSIONS, LOCKED_ROLES, normalisePermissions, presetFor, type Permission } from "@/lib/permissions";
import { basicRolePresets, can, type Viewer } from "@/lib/staff-data";

export type AccessInput = {
  /** A custom role to take its permissions from. Null to use the basic role's preset or the list below. */
  customRoleId: string | null;
  /** An explicit list of permissions. Ignored when a custom role is chosen. Undefined means the preset. */
  permissions: unknown;
};

export type AccessResult =
  | { ok: true; permissions: Permission[]; customRoleId: string | null }
  | { ok: false; status: 400 | 403 | 404; error: string; fieldErrors?: Record<string, string> };

/**
 * Works out what a person's access will be, and checks the viewer may give it. Owners and administrators are
 * fixed to every permission. A custom role gives its own list. Otherwise the list sent is used, or the basic
 * role's preset. Nobody can give a permission they do not hold themselves. Only owners can make administrators.
 */
export async function resolveAccess(workspaceId: number, viewer: Viewer, role: string, input: AccessInput): Promise<AccessResult> {
  if (role === "ADMIN" && viewer.role !== "OWNER") {
    return { ok: false, status: 403, error: "Only the clinic owner can make someone an administrator." };
  }
  if ((LOCKED_ROLES as readonly string[]).includes(role)) {
    return { ok: true, permissions: [...ALL_PERMISSIONS], customRoleId: null };
  }

  let permissions: Permission[];
  let customRoleId: string | null = null;

  if (input.customRoleId) {
    const custom = await db.customRole.findFirst({ where: { id: input.customRoleId, workspaceId }, select: { id: true, permissions: true } });
    if (!custom) return { ok: false, status: 404, error: "That custom role could not be found." };
    permissions = normalisePermissions(custom.permissions) ?? [];
    customRoleId = custom.id;
  } else if (input.permissions !== undefined) {
    const list = normalisePermissions(input.permissions);
    if (!list) return { ok: false, status: 400, error: "Some permissions are not recognised.", fieldErrors: { permissions: "Choose permissions from the list." } };
    permissions = list;
  } else {
    permissions = presetFor(role, await basicRolePresets(workspaceId));
  }

  const notHeld = permissions.filter((p) => !can(viewer, p));
  if (notHeld.length > 0) {
    return { ok: false, status: 403, error: "You can only give permissions you have yourself." };
  }
  return { ok: true, permissions, customRoleId };
}
