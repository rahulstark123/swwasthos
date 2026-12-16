"use client";

import { useState, type FormEvent } from "react";
import { Badge, Card, CardHeader, Icon } from "./ui";
import { useToast } from "@/components/toast";
import { ALL_PERMISSIONS, PERMISSIONS, type Permission } from "@/lib/permissions";
import { CUSTOM_ROLE_DESCRIPTION_MAX, CUSTOM_ROLE_NAME_MAX } from "@/lib/custom-role-limits";
import type { CustomRoleRow, StaffMemberRow } from "@/lib/staff-types";
import { OFFLINE_MESSAGE } from "@/lib/use-api";
import { COMMUNITY_LAUNCHED } from "@/lib/feature-flags";

const inputClass =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
const labelClass = "flex flex-col gap-1 font-label text-label-lg text-on-surface";

const permissionLabel = (key: string) => PERMISSIONS.find((p) => p.key === key)?.label ?? key;

/**
 * The permission checkboxes for one person or one custom role. `allowed` is what the signed-in person holds:
 * they can only give what they have, so the rest are shown but cannot be changed. `locked` is for the owner and
 * administrators, who always have every permission.
 */
export function AccessFields({
  value,
  onChange,
  locked = false,
  allowed,
  idPrefix,
}: {
  value: readonly string[];
  onChange: (next: Permission[]) => void;
  locked?: boolean;
  allowed: readonly string[];
  idPrefix: string;
}) {
  const toggle = (key: Permission) => {
    const next = ALL_PERMISSIONS.filter((p) => (p === key ? !value.includes(p) : value.includes(p)));
    onChange(next);
  };
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="font-label text-label-lg text-on-surface">Permissions</legend>
      {locked && (
        <p className="flex items-center gap-2 rounded-sm bg-surface-container-low px-gutter-md py-2 font-body text-body-sm text-on-surface-variant">
          <Icon name="lock" className="text-title-md" />
          Owners and administrators always have every permission. This cannot be reduced.
        </p>
      )}
      <ul className="grid gap-2 sm:grid-cols-2">
        {PERMISSIONS.filter((p) => COMMUNITY_LAUNCHED || p.key !== "community").map((p) => {
          const checked = value.includes(p.key);
          const youHoldIt = allowed.includes(p.key);
          const disabled = locked || !youHoldIt;
          return (
            <li key={p.key}>
              <label
                htmlFor={`${idPrefix}-${p.key}`}
                className={`flex h-full cursor-pointer items-start gap-3 rounded-md border px-gutter-md py-2.5 ${
                  checked ? "border-primary bg-soft-mint/60" : "border-outline-variant bg-surface"
                } ${disabled ? "cursor-default opacity-80" : "hover:border-primary"}`}
              >
                <input
                  id={`${idPrefix}-${p.key}`}
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => toggle(p.key)}
                  className="mt-1 h-4 w-4 shrink-0 accent-primary"
                />
                <span className="min-w-0">
                  <span className="block font-label text-label-lg text-on-surface">{p.label}</span>
                  <span className="block font-body text-body-sm text-on-surface-variant">
                    {p.blurb}
                    {!locked && !youHoldIt ? " You do not have this, so you cannot give it." : ""}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

/** The four basic roles, with what each starts with. The owner and administrator are fixed. */
const BASIC_ROLES: { role: "OWNER" | "ADMIN" | "DOCTOR" | "RECEPTIONIST"; label: string; blurb: string; locked: boolean }[] = [
  { role: "OWNER", label: "Clinic owner", blurb: "Runs the clinic. Holds every permission, and nobody can take any away.", locked: true },
  { role: "ADMIN", label: "Clinic administrator", blurb: "Manages the team and the clinic. Holds every permission. Only the owner can make someone an administrator.", locked: true },
  { role: "DOCTOR", label: "Doctor", blurb: "What every doctor starts with. Editing it changes it for everyone in this role who has no custom role.", locked: false },
  { role: "RECEPTIONIST", label: "Receptionist", blurb: "What every receptionist starts with. Editing it changes it for everyone in this role who has no custom role.", locked: false },
];

type EditableRole = "DOCTOR" | "RECEPTIONIST";
type BasicRoleLists = Record<EditableRole, string[]>;

/**
 * The Roles tab: the four basic roles, and the custom roles the clinic has built. Owners and administrators
 * see the same thing; the person's own permissions limit what they can change in a custom role.
 */
export function RolesPanel({
  customRoles,
  members,
  basicRoles,
  viewerPermissions,
  onChanged,
}: {
  customRoles: CustomRoleRow[];
  members: StaffMemberRow[];
  basicRoles: BasicRoleLists;
  viewerPermissions: readonly string[];
  onChanged: (message: string) => void;
}) {
  const [editing, setEditing] = useState<CustomRoleRow | "new" | null>(null);
  const [editingBasic, setEditingBasic] = useState<EditableRole | null>(null);

  return (
    <div className="flex flex-col gap-gutter-lg">
      <Card>
        <CardHeader title="Basic roles" />
        <div className="grid grid-cols-1 gap-gutter-md p-gutter-lg md:grid-cols-2">
          {BASIC_ROLES.map((r) => {
            const perms = r.locked ? [] : basicRoles[r.role as EditableRole];
            const count = members.filter((m) => m.role === r.role && m.status !== "INACTIVE").length;
            return (
              <div key={r.role} className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface p-gutter-lg">
                <div className="flex items-start justify-between gap-gutter-md">
                  <div className="min-w-0">
                    <p className="font-title text-title-md text-on-surface">{r.label}</p>
                    <p className="mt-1 font-body text-body-sm text-on-surface-variant">{r.blurb}</p>
                  </div>
                  <Badge tone={r.locked ? "info" : "neutral"}>{r.locked ? "Fixed" : "Editable"}</Badge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {r.locked ? (
                    <Badge tone="success">All permissions</Badge>
                  ) : (
                    perms.map((p) => (
                      <Badge key={p} tone="neutral">
                        {permissionLabel(p)}
                      </Badge>
                    ))
                  )}
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-gutter-sm">
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {count} {count === 1 ? "person" : "people"} in this role
                  </p>
                  {!r.locked && (
                    <button
                      type="button"
                      onClick={() => setEditingBasic(r.role as EditableRole)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low"
                    >
                      <Icon name="edit" className="text-title-md" />
                      Edit {r.label.toLowerCase()} access
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Custom roles"
          action={
            <button
              type="button"
              onClick={() => setEditing("new")}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-gutter-md py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover"
            >
              <Icon name="add" className="text-title-md" />
              New custom role
            </button>
          }
        />
        {customRoles.length === 0 ? (
          <p className="p-gutter-xl text-center font-body text-body-md text-on-surface-variant">
            No custom roles yet. Make one for a job the basic roles do not fit, such as a front-desk lead who also sees reports.
          </p>
        ) : (
          <ul className="divide-y divide-outline-variant">
            {customRoles.map((r) => (
              <li key={r.id} className="flex flex-col gap-gutter-sm p-gutter-lg md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <p className="font-label text-label-lg text-on-surface">{r.name}</p>
                  {r.description && <p className="font-body text-body-sm text-on-surface-variant">{r.description}</p>}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {r.permissions.length === 0 ? (
                      <Badge tone="warning">No permissions</Badge>
                    ) : (
                      r.permissions.map((p) => (
                        <Badge key={p} tone="neutral">
                          {permissionLabel(p)}
                        </Badge>
                      ))
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-gutter-sm">
                  <span className="font-body text-body-sm text-on-surface-variant">
                    {r.memberCount} {r.memberCount === 1 ? "person" : "people"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditing(r)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low"
                  >
                    <Icon name="edit" className="text-title-md" />
                    Edit
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {editing && (
        <RoleBuilderDialog
          role={editing === "new" ? null : editing}
          viewerPermissions={viewerPermissions}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            onChanged(message);
          }}
        />
      )}

      {editingBasic && (
        <BasicRoleDialog
          role={editingBasic}
          label={BASIC_ROLES.find((r) => r.role === editingBasic)?.label ?? editingBasic}
          current={basicRoles[editingBasic]}
          affected={members.filter((m) => m.role === editingBasic && m.customRoleId === null && m.status !== "INACTIVE").length}
          viewerPermissions={viewerPermissions}
          onClose={() => setEditingBasic(null)}
          onSaved={(message) => {
            setEditingBasic(null);
            onChanged(message);
          }}
        />
      )}
    </div>
  );
}

/**
 * Changes what a basic role starts with. The change goes to everyone in that role who has no custom role, and to
 * invitations not yet accepted. The person can only give permissions they hold themselves.
 */
function BasicRoleDialog({
  role,
  label,
  current,
  affected,
  viewerPermissions,
  onClose,
  onSaved,
}: {
  role: EditableRole;
  label: string;
  current: readonly string[];
  affected: number;
  viewerPermissions: readonly string[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [permissions, setPermissions] = useState<Permission[]>(current as Permission[]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  // Changing this role needs the permissions it holds now as well, so it cannot be used to widen or shrink beyond the viewer.
  const holdsAll = current.every((p) => viewerPermissions.includes(p));
  const unchanged = permissions.length === current.length && permissions.every((p) => current.includes(p));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (permissions.length === 0) {
      setError("Choose at least one permission, or the role would have no access at all.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/roles/basic", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, permissions }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.fieldErrors?.permissions ?? body?.error ?? "Could not save the role. Try again.");
        return;
      }
      onSaved(`${label} access is saved. ${body?.updated ?? 0} ${body?.updated === 1 ? "person" : "people"} now have it.`);
    } catch {
      toast.error(OFFLINE_MESSAGE);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 sm:items-center sm:p-gutter-md" role="dialog" aria-modal="true" aria-labelledby="basic-role-title">
      <div className="saas-shadow flex max-h-[92vh] w-full max-w-2xl flex-col overflow-y-auto rounded-t-xl border border-outline-variant bg-surface p-gutter-xl sm:rounded-xl">
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 id="basic-role-title" className="font-headline text-headline-md text-on-surface">
              Edit {label.toLowerCase()} access
            </h2>
            <p className="mt-1 font-body text-body-sm text-on-surface-variant">
              New {label.toLowerCase()}s start with this. Changing it updates the {affected} {affected === 1 ? "person" : "people"} in this role who has no custom role.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex h-9 w-9 items-center justify-center rounded-sm bg-surface-container-low text-on-surface hover:bg-surface-container">
            <Icon name="close" className="text-title-md" />
          </button>
        </div>

        <form onSubmit={save} noValidate className="mt-gutter-lg flex flex-col gap-gutter-md">
          {!holdsAll && (
            <p className="rounded-sm bg-warning-container px-gutter-md py-2 font-body text-body-sm text-on-warning-container">
              This role has permissions you do not hold, so you cannot change it. Ask an owner or administrator.
            </p>
          )}
          <p className="rounded-sm bg-surface-container-low px-gutter-md py-2 font-body text-body-sm text-on-surface-variant">
            Individual changes made to someone in this role from Team are replaced when you save.
          </p>

          <AccessFields idPrefix="basic-role" value={permissions} onChange={setPermissions} allowed={viewerPermissions} />
          {error && <span className="font-body text-body-sm font-normal text-error">{error}</span>}

          <div className="mt-gutter-sm flex flex-wrap items-center justify-end gap-gutter-sm">
            <button type="button" onClick={onClose} className="rounded-full border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || !holdsAll || unchanged}
              className="rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-60"
            >
              {busy ? "Saving…" : "Save access"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Makes a custom role or changes one. The name and the permissions are checked here for quick feedback and again on
 * the server. Changing a role changes it for everyone who has it, straight away.
 */
export function RoleBuilderDialog({
  role,
  viewerPermissions,
  onClose,
  onSaved,
}: {
  role: CustomRoleRow | null;
  viewerPermissions: readonly string[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(role?.name ?? "");
  const [description, setDescription] = useState(role?.description ?? "");
  const [permissions, setPermissions] = useState<Permission[]>((role?.permissions ?? []) as Permission[]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const toast = useToast();

  const holdsAll = role ? role.permissions.every((p) => viewerPermissions.includes(p)) : true;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(role ? `/api/roles/${role.id}` : "/api/roles", {
        method: role ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, permissions }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        if (body?.fieldErrors) setErrors(body.fieldErrors);
        toast.error(body?.error ?? "Could not save the role. Try again.");
        return;
      }
      onSaved(role ? `${body.name} is saved. Everyone with this role has the new permissions.` : `${body.name} is ready to give to staff.`);
    } catch {
      toast.error(OFFLINE_MESSAGE);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!role) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/roles/${role.id}`, { method: "DELETE", cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(body?.error ?? "Could not delete the role. Try again.");
        return;
      }
      onSaved(`${role.name} is deleted. People who had it keep their current permissions.`);
    } catch {
      toast.error(OFFLINE_MESSAGE);
    } finally {
      setBusy(false);
    }
  };

  const err = (key: string) => (errors[key] ? <span className="font-body text-body-sm font-normal text-error">{errors[key]}</span> : null);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 sm:items-center sm:p-gutter-md" role="dialog" aria-modal="true" aria-labelledby="role-builder-title">
      <div className="saas-shadow flex max-h-[92vh] w-full max-w-2xl flex-col overflow-y-auto rounded-t-xl border border-outline-variant bg-surface p-gutter-xl sm:rounded-xl">
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 id="role-builder-title" className="font-headline text-headline-md text-on-surface">
              {role ? "Edit custom role" : "New custom role"}
            </h2>
            <p className="mt-1 font-body text-body-sm text-on-surface-variant">Pick what this role can do. Then give it to people from Team.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex h-9 w-9 items-center justify-center rounded-sm bg-surface-container-low text-on-surface hover:bg-surface-container">
            <Icon name="close" className="text-title-md" />
          </button>
        </div>

        <form onSubmit={save} noValidate className="mt-gutter-lg flex flex-col gap-gutter-md">
          <label className={labelClass}>
            Role name
            <input value={name} maxLength={CUSTOM_ROLE_NAME_MAX} onChange={(e) => setName(e.target.value)} placeholder="e.g. Front-desk lead" className={inputClass} />
            {err("name")}
          </label>
          <label className={labelClass}>
            What this role is for (optional)
            <input value={description} maxLength={CUSTOM_ROLE_DESCRIPTION_MAX} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Runs the front desk and checks the day's bills" className={inputClass} />
            {err("description")}
          </label>

          {!holdsAll && (
            <p className="rounded-sm bg-warning-container px-gutter-md py-2 font-body text-body-sm text-on-warning-container">
              This role has permissions you do not hold, so you cannot change them. Ask an owner or administrator.
            </p>
          )}

          <AccessFields
            idPrefix="role-builder"
            value={permissions}
            onChange={setPermissions}
            allowed={viewerPermissions}
          />
          {err("permissions")}

          {confirmingDelete ? (
            <div className="flex flex-col gap-gutter-sm rounded-md border border-error/40 bg-error-container/40 p-gutter-md">
              <p className="font-body text-body-md text-on-surface">
                Delete this role? People who have it keep their current permissions, but they are no longer linked to the role.
              </p>
              <div className="flex justify-end gap-gutter-sm">
                <button type="button" onClick={() => setConfirmingDelete(false)} className="rounded-full border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                  Keep the role
                </button>
                <button type="button" onClick={remove} disabled={busy} className="rounded-full bg-error px-gutter-lg py-2.5 font-label text-label-lg text-on-error hover:opacity-90 disabled:opacity-60">
                  {busy ? "Deleting…" : "Delete role"}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
              {role && holdsAll ? (
                <button type="button" onClick={() => setConfirmingDelete(true)} className="rounded-full px-gutter-md py-2.5 font-label text-label-lg text-error hover:bg-error-container/40">
                  Delete role
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-gutter-sm">
                <button type="button" onClick={onClose} className="rounded-full border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                  Cancel
                </button>
                <button type="submit" disabled={busy || !holdsAll} className="rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-60">
                  {busy ? "Saving…" : role ? "Save role" : "Create role"}
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
