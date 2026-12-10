import "server-only";
import { db } from "@/lib/db";
import { EDITABLE_BASIC_ROLES, normalisePermissions, type BasicRolePresets, type EditableBasicRole, type Permission } from "@/lib/permissions";
import { basicRolePresets, can, type Viewer } from "@/lib/staff-data";

export type BasicRoleResult =
  | { ok: true; presets: BasicRolePresets; updated: number }
  | { ok: false; status: 400 | 403; error: string; fieldErrors?: Record<string, string> };

/**
 * Changes what a basic role (doctor or receptionist) starts with, and applies it to everyone who holds that role
 * and has no custom role. People with a custom role keep that role's permissions. The viewer needs the Team
 * permission and must hold both the current and the new permissions, so they cannot widen or shrink access beyond
 * their own. Owners and administrators are fixed and cannot be changed here.
 */
export async function updateBasicRole(workspaceId: number, viewer: Viewer, input: { role: unknown; permissions: unknown }): Promise<BasicRoleResult> {
  if (!can(viewer, "team")) return { ok: false, status: 403, error: "You need the Team permission to change roles." };

  const role = EDITABLE_BASIC_ROLES.find((r) => r === input.role) as EditableBasicRole | undefined;
  if (!role) {
    return { ok: false, status: 400, error: "Only the doctor and receptionist roles can be changed. Owners and administrators always have every permission." };
  }

  const next = normalisePermissions(input.permissions);
  if (!next) return { ok: false, status: 400, error: "Some details need fixing.", fieldErrors: { permissions: "Choose permissions from the list." } };

  const presets = await basicRolePresets(workspaceId);
  const current: Permission[] = presets[role];
  if (current.some((p) => !can(viewer, p))) {
    return { ok: false, status: 403, error: "You can only change a role that holds permissions you have yourself." };
  }
  if (next.some((p) => !can(viewer, p))) {
    return { ok: false, status: 403, error: "You can only give permissions you have yourself." };
  }

  const updated: BasicRolePresets = { ...presets, [role]: next };
  const [, members] = await db.$transaction([
    db.workspace.update({ where: { id: workspaceId }, data: { basicRolePermissions: updated } }),
    db.membership.updateMany({ where: { workspaceId, role, customRoleId: null }, data: { permissions: next } }),
    db.invitation.updateMany({ where: { workspaceId, role, customRoleId: null, acceptedAt: null }, data: { permissions: next } }),
  ]);

  return { ok: true, presets: updated, updated: members.count };
}
