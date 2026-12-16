"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Avatar, Badge, Card, CardHeader, Icon } from "./ui";
import { Pagination, usePagination } from "./pagination";
import { Skeleton, SkeletonStats, SkeletonTable } from "./skeleton";
import { INVITABLE_ROLES, type CustomRoleRow, type StaffMemberRow, type StaffResponse, type StaffRole, type StaffStatus } from "@/lib/staff-types";
import { presetFor, type BasicRolePresets, type Permission } from "@/lib/permissions";
import { AccessFields, RolesPanel } from "./staff-access";
import { ROLE_LABELS } from "@/lib/workspace-types";
import { useApi } from "@/lib/use-api";
import { PhoneField } from "@/components/onboarding/ui";
import { passwordRules } from "@/lib/auth/validation";
import { suggestPassword, validateNewStaff, validateStaffDetails, type NewStaffInput, type StaffDetailsInput } from "@/lib/staff-form";
import { splitPhone } from "@/lib/phone";
import { useDateFormatter, useWorkspace } from "./workspace-context";
import { useToast } from "@/components/toast";

const statusBadge: Record<StaffStatus, { tone: "success" | "warning" | "neutral"; label: string }> = {
  ACTIVE: { tone: "success", label: "Active" },
  INVITED: { tone: "warning", label: "Invite pending" },
  INACTIVE: { tone: "neutral", label: "Inactive" },
};

const inputClass =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
const labelClass = "flex flex-col gap-1 font-label text-label-lg text-on-surface";

/**
 * The clinic's team, from /api/staff (cached, so coming back to the page is instant). Owners and
 * administrators can invite people and activate or deactivate team members. Everyone else gets a message
 * instead of the list.
 */
/** The built-in starting access, used until the clinic has saved its own. */
const BUILTIN_BASIC_ROLES: BasicRolePresets = { DOCTOR: presetFor("DOCTOR"), RECEPTIONIST: presetFor("RECEPTIONIST") };

export default function StaffDirectory() {
  const { data: fetched, error, loading, reload } = useApi<StaffResponse>("/api/staff");
  const fmtDate = useDateFormatter();
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | StaffRole>("all");
  const [inviteOpen, setInviteOpen] = useState(false);
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [editing, setEditing] = useState<StaffMemberRow | null>(null);
  const [removing, setRemoving] = useState<StaffMemberRow | null>(null);
  const [view, setView] = useState<"team" | "roles">("team");
  const { load: workspaceLoad } = useWorkspace();
  const me = workspaceLoad.status === "ready" ? workspaceLoad.data.profile : null;
  const isOwner = me?.role === "OWNER";
  const viewerPermissions: Permission[] = (me?.permissions ?? []) as Permission[];

  // Nothing to show yet: skeletons. Otherwise the list (kept on screen while it refreshes) or the error.
  const current = loading ? null : { data: fetched ?? null, error: fetched ? null : error };
  const data = current?.data ?? null;
  const members = useMemo(() => fetched?.members ?? [], [fetched]);
  const invitations = useMemo(() => fetched?.invitations ?? [], [fetched]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter(
      (m) =>
        (roleFilter === "all" || m.role === roleFilter) &&
        (!q || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || (m.department ?? "").toLowerCase().includes(q)),
    );
  }, [members, query, roleFilter]);

  const paged = usePagination(visible, 10);

  const setStatus = async (membershipId: string, status: "ACTIVE" | "INACTIVE") => {
    setBusyId(membershipId);
    try {
      const res = await fetch(`/api/staff/${membershipId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(body?.error ?? "Could not change this person's access.");
        return;
      }
      toast.success(status === "ACTIVE" ? "Access turned on." : "Access turned off.");
      void reload();
    } finally {
      setBusyId(null);
    }
  };

  // Loading: skeletons in the shape of the page.
  if (!current) {
    return (
      <div role="status" aria-busy="true" className="flex flex-col gap-gutter-lg">
        <span className="sr-only">Loading the team</span>
        <SkeletonStats count={3} />
        <Card>
          <div className="flex items-center justify-between border-b border-outline-variant px-gutter-lg py-gutter-md">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-9 w-32" />
          </div>
          <SkeletonTable rows={5} columns={4} />
        </Card>
      </div>
    );
  }

  if (current.error) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-md border border-outline-variant bg-surface p-gutter-lg">
        <p className="font-title text-title-md text-on-surface">We could not load the team.</p>
        <p className="font-body text-body-md text-on-surface-variant">{current.error}</p>
        {current.error.startsWith("Only") ? null : (
          <button type="button" onClick={() => void reload()} className="rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
            Try again
          </button>
        )}
      </div>
    );
  }

  const activeCount = members.filter((m) => m.status === "ACTIVE").length;
  const doctorCount = members.filter((m) => m.role === "DOCTOR" && m.status === "ACTIVE").length;
  const pendingCount = invitations.length + members.filter((m) => m.status === "INVITED").length;

  return (
    <div className="flex flex-col gap-gutter-lg">
      {data?.canManage && (
        <div role="tablist" aria-label="Team sections" className="flex flex-wrap gap-gutter-sm">
          {(["team", "roles"] as const).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={view === key}
              onClick={() => setView(key)}
              className={`rounded-full px-gutter-md py-1.5 font-label text-label-lg transition-colors duration-state-change ${
                view === key ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {key === "team" ? "Team" : "Roles and permissions"}
            </button>
          ))}
        </div>
      )}
      {view === "roles" && data?.canManage ? (
        <RolesPanel
          customRoles={data.customRoles}
          basicRoles={data.basicRoles}
          members={members}
          viewerPermissions={viewerPermissions}
          onChanged={(message) => {
            toast.success(message);
            void reload();
          }}
        />
      ) : (
      <>
      <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
        {[
          { label: "Active staff", value: activeCount, icon: "group" },
          { label: "Doctors", value: doctorCount, icon: "stethoscope" },
          { label: "Invites pending", value: pendingCount, icon: "mail" },
        ].map((s) => (
          <div key={s.label} className="card-shadow flex items-center justify-between rounded-lg border border-outline-variant bg-surface p-gutter-lg">
            <div>
              <p className="font-label text-label-md text-on-surface-variant">{s.label}</p>
              <p className="font-headline text-headline-md tabular-nums text-on-surface">{s.value}</p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-sm bg-soft-mint text-on-soft-mint">
              <Icon name={s.icon} className="text-title-md" />
            </span>
          </div>
        ))}
      </div>

      <Card>
        <CardHeader
          title="Team members"
          action={
            data?.canManage ? (
              <button type="button" onClick={() => setInviteOpen(true)} className="inline-flex items-center gap-2 rounded-full bg-primary px-gutter-md py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover">
                <Icon name="person_add" className="text-title-md" />
                Add staff member
              </button>
            ) : undefined
          }
        />
        <div className="flex flex-col gap-gutter-md border-b border-outline-variant p-gutter-lg md:flex-row md:items-center md:justify-between">
          <label className="flex h-11 w-full items-center gap-2 rounded-sm border border-outline bg-surface px-gutter-md focus-within:border-emerald focus-within:ring-[3px] focus-within:ring-emerald/20 md:max-w-sm">
            <Icon name="search" className="text-title-md text-on-surface-variant" />
            <span className="sr-only">Search staff by name, email or department</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email or department"
              className="w-full border-0 bg-transparent p-0 font-body text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:ring-0"
            />
          </label>
          <div role="group" aria-label="Filter by role" className="flex flex-wrap gap-gutter-sm">
            {(["all", ...INVITABLE_ROLES, "OWNER"] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={roleFilter === k}
                onClick={() => setRoleFilter(k)}
                className={`rounded-full px-gutter-md py-1.5 font-label text-label-lg transition-colors duration-state-change ${
                  roleFilter === k ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {k === "all" ? "Everyone" : ROLE_LABELS[k]}
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="p-gutter-xl text-center font-body text-body-md text-on-surface-variant">
            {members.length === 0 ? "No team members yet." : "No staff match this search."}
          </p>
        ) : (
          <ul className="divide-y divide-outline-variant">
            {paged.pageItems.map((p) => {
              const s = statusBadge[p.status];
              return (
                <li key={p.id} className="flex flex-col gap-gutter-sm p-gutter-lg md:flex-row md:items-center md:gap-gutter-md">
                  <div className="flex min-w-0 flex-1 items-center gap-gutter-md">
                    <Avatar name={p.name} />
                    <div className="min-w-0">
                      <p className="truncate font-label text-label-lg text-on-surface">
                        {p.name}
                        {p.isYou && <span className="ml-2 font-body text-body-sm text-on-surface-variant">(you)</span>}
                      </p>
                      <p className="truncate font-body text-body-sm text-on-surface-variant">{p.email}</p>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-wrap items-center gap-gutter-sm md:justify-end">
                    <span className="max-w-[16rem] truncate font-body text-body-sm text-on-surface-variant" title={p.branches.join(", ")}>
                      {p.speciality ?? p.department ?? (p.branches[0] ?? "")}
                    </span>
                    <Badge tone="info">{p.roleLabel}</Badge>
                    {p.customRoleName && <Badge tone="neutral">Custom: {p.customRoleName}</Badge>}
                    <Badge tone={s.tone}>{s.label}</Badge>
                    <span className="font-body text-body-sm text-on-surface-variant">Joined {fmtDate(new Date(p.joinedAt))}</span>
                    {p.canChange && p.status !== "INVITED" && (
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => setStatus(p.id, p.status === "ACTIVE" ? "INACTIVE" : "ACTIVE")}
                        className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
                      >
                        <Icon name={p.status === "ACTIVE" ? "person_off" : "how_to_reg"} className="text-title-md" />
                        {p.status === "ACTIVE" ? "Deactivate" : "Reactivate"}
                      </button>
                    )}
                    {p.canChange && (
                      <div className="relative">
                        <button
                          type="button"
                          aria-label={`More options for ${p.name}`}
                          aria-haspopup="menu"
                          aria-expanded={menuFor === p.id}
                          onClick={() => setMenuFor(menuFor === p.id ? null : p.id)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low"
                        >
                          <Icon name="more_vert" className="text-title-md" />
                        </button>
                        {menuFor === p.id && (
                          <>
                            <button type="button" tabIndex={-1} aria-label="Close menu" onClick={() => setMenuFor(null)} className="fixed inset-0 z-10 cursor-default" />
                            <div role="menu" className="absolute right-0 top-full z-20 mt-1 w-48 overflow-hidden rounded-md border border-outline-variant bg-surface py-1 shadow-lg">
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setMenuFor(null);
                                  setEditing(p);
                                }}
                                className="flex w-full items-center gap-2 px-gutter-md py-2 text-left font-label text-label-lg text-on-surface hover:bg-surface-container-low"
                              >
                                <Icon name="edit" className="text-title-md" />
                                Edit details
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setMenuFor(null);
                                  setRemoving(p);
                                }}
                                className="flex w-full items-center gap-2 px-gutter-md py-2 text-left font-label text-label-lg text-error hover:bg-error-container/40"
                              >
                                <Icon name="delete" className="text-title-md" />
                                Remove from team
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <Pagination p={paged} noun="team members" />
      </Card>

      {invitations.length > 0 && (
        <Card>
          <CardHeader title="Pending invitations" />
          <ul className="divide-y divide-outline-variant">
            {invitations.map((i) => (
              <li key={i.id} className="flex flex-col gap-gutter-sm p-gutter-lg md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <p className="truncate font-label text-label-lg text-on-surface">{i.name ?? i.email}</p>
                  <p className="truncate font-body text-body-sm text-on-surface-variant">
                    {i.email}
                    {i.department ? ` · ${i.department}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <Badge tone="info">{i.roleLabel}</Badge>
                  <Badge tone="warning">Invite pending</Badge>
                  <span className="font-body text-body-sm text-on-surface-variant">Expires {fmtDate(new Date(i.expiresAt))}</span>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {inviteOpen && (
        <AddStaffDialog
          customRoles={data?.customRoles ?? []}
          basicRoles={(data?.basicRoles as BasicRolePresets | undefined) ?? BUILTIN_BASIC_ROLES}
          isOwner={isOwner}
          viewerPermissions={viewerPermissions}
          onClose={() => setInviteOpen(false)}
          onAdded={(message) => {
            toast.success(message);
            void reload();
          }}
        />
      )}

      {editing && (
        <EditStaffDialog
          member={editing}
          customRoles={data?.customRoles ?? []}
          basicRoles={(data?.basicRoles as BasicRolePresets | undefined) ?? BUILTIN_BASIC_ROLES}
          isOwner={isOwner}
          viewerPermissions={viewerPermissions}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            toast.success(message);
            void reload();
          }}
        />
      )}

      {removing && (
        <RemoveStaffDialog
          member={removing}
          onClose={() => setRemoving(null)}
          onRemoved={(message) => {
            setRemoving(null);
            toast.success(message);
            void reload();
          }}
        />
      )}
      </>
      )}
    </div>
  );
}

/** Whether two permission lists hold the same permissions. */
function sameAccess(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((p) => b.includes(p));
}

/**
 * The access picker for one person: a standard starting point, a custom role, or permissions set by hand. Picking a
 * custom role copies its permissions; changing a box means the person has custom permissions instead.
 */
function AccessPicker({
  role,
  customRoleId,
  permissions,
  customRoles,
  basicRoles,
  viewerPermissions,
  locked,
  idPrefix,
  onCustomRole,
  onPermissions,
}: {
  role: string;
  customRoleId: string | null;
  permissions: readonly string[];
  customRoles: CustomRoleRow[];
  basicRoles: BasicRolePresets;
  viewerPermissions: readonly string[];
  locked: boolean;
  idPrefix: string;
  onCustomRole: (id: string | null, permissions: Permission[]) => void;
  onPermissions: (next: Permission[]) => void;
}) {
  const standard = presetFor(role, basicRoles);
  const handChosen = customRoleId === null && !sameAccess(permissions, standard);
  const value = customRoleId ?? (handChosen ? "__custom" : "");
  return (
    <div className="flex flex-col gap-gutter-md">
      {!locked && (
        <label className={labelClass}>
          Access
          <select
            id={`${idPrefix}-access`}
            value={value}
            onChange={(e) => {
              const picked = e.target.value;
              if (picked === "__custom") return;
              if (picked === "") {
                onCustomRole(null, standard);
                return;
              }
              const custom = customRoles.find((c) => c.id === picked);
              if (custom) onCustomRole(custom.id, custom.permissions as Permission[]);
            }}
            className={inputClass}
          >
            <option value="">Standard for {ROLE_LABELS[role] ?? role}</option>
            {customRoles.map((c) => (
              <option key={c.id} value={c.id}>
                Custom: {c.name}
              </option>
            ))}
            {handChosen && <option value="__custom">Custom permissions</option>}
          </select>
          <span className="font-body text-body-sm font-normal text-on-surface-variant">
            Standard gives the starting permissions for this role. Change a box below to set permissions by hand.
          </span>
        </label>
      )}
      <AccessFields idPrefix={`${idPrefix}-perm`} value={permissions} onChange={onPermissions} locked={locked} allowed={viewerPermissions} />
    </div>
  );
}

/**
 * Adds a team member with their own login: name, email, phone (required), role, access and a first password.
 * After saving, the login details are shown once so the owner can pass them on privately.
 */
function AddStaffDialog({
  basicRoles,
  onClose,
  onAdded,
  customRoles,
  isOwner,
  viewerPermissions,
}: {
  onClose: () => void;
  onAdded: (message: string) => void;
  customRoles: CustomRoleRow[];
  basicRoles: BasicRolePresets;
  isOwner: boolean;
  viewerPermissions: readonly string[];
}) {
  const [form, setForm] = useState<NewStaffInput>({
    fullName: "",
    email: "",
    phoneCountry: "IN",
    phone: "",
    password: "",
    role: "RECEPTIONIST",
    speciality: "",
    department: "",
    customRoleId: null,
    permissions: presetFor("RECEPTIONIST", basicRoles),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [created, setCreated] = useState<{ name: string; email: string; password: string; roleLabel: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const toast = useToast();

  const set = <K extends keyof NewStaffInput>(key: K, value: NewStaffInput[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  };

  // Changing the role moves to that role's starting permissions, unless a custom role is chosen.
  const chooseRole = (role: string) => {
    setForm((f) => ({
      ...f,
      role,
      customRoleId: role === "ADMIN" ? null : f.customRoleId,
      permissions: role === "ADMIN" || !f.customRoleId ? presetFor(role, basicRoles) : f.permissions,
    }));
    setErrors((e) => {
      const next = { ...e };
      delete next.role;
      return next;
    });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateNewStaff(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (res.status === 201) {
        setCreated({ name: body.name, email: body.email, password: form.password, roleLabel: body.roleLabel });
        onAdded(`${body.name} is added as ${body.roleLabel} and can sign in now.`);
        return;
      }
      if (body?.fieldErrors) setErrors(body.fieldErrors);
      toast.error(body?.error ?? "Could not add this person. Try again.");
    } catch {
      toast.error("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const copyDetails = async () => {
    if (!created) return;
    const text = `Swwasth OS sign-in\nEmail: ${created.email}\nPassword: ${created.password}\nSign in at: ${window.location.origin}/login`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      window.prompt("Copy these sign-in details", text);
    }
  };

  const err = (key: keyof NewStaffInput) =>
    errors[key] ? <span className="font-body text-body-sm font-normal text-error">{errors[key]}</span> : null;

  const roleOptions = INVITABLE_ROLES.filter((r) => r !== "ADMIN" || isOwner);
  const roleLocked = form.role === "ADMIN";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-gutter-md" role="dialog" aria-modal="true" aria-labelledby="add-staff-title">
      <div className="saas-shadow flex max-h-[92vh] w-full max-w-lg flex-col overflow-y-auto rounded-xl border border-outline-variant bg-surface p-gutter-xl">
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 id="add-staff-title" className="font-headline text-headline-md text-on-surface">
              {created ? "Team member added" : "Add a team member"}
            </h2>
            <p className="mt-1 font-body text-body-sm text-on-surface-variant">
              {created ? "They can sign in straight away." : "They get their own login, and see only what their access allows."}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex h-9 w-9 items-center justify-center rounded-sm bg-surface-container-low text-on-surface hover:bg-surface-container">
            <Icon name="close" className="text-title-md" />
          </button>
        </div>

        {created ? (
          <div className="mt-gutter-lg flex flex-col gap-gutter-md">
            <dl className="flex flex-col gap-1 rounded-md bg-background p-gutter-md font-body text-body-md">
              <div className="flex justify-between gap-gutter-md">
                <dt className="text-on-surface-variant">Name</dt>
                <dd className="text-right text-on-surface">
                  {created.name} · {created.roleLabel}
                </dd>
              </div>
              <div className="flex justify-between gap-gutter-md">
                <dt className="text-on-surface-variant">Email</dt>
                <dd className="text-right font-mono text-mono-md text-on-surface">{created.email}</dd>
              </div>
              <div className="flex justify-between gap-gutter-md">
                <dt className="text-on-surface-variant">Password</dt>
                <dd className="text-right font-mono text-mono-md text-on-surface">{created.password}</dd>
              </div>
            </dl>
            <p className="rounded-sm bg-warning-container px-gutter-md py-2 font-body text-body-sm text-on-warning-container">
              Share these details privately, for example in person. This is the only time the password is shown. Ask them to change it after they sign in.
            </p>
            <div className="flex justify-end gap-gutter-sm">
              <button type="button" onClick={copyDetails} className="rounded-full border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                {copied ? "Copied" : "Copy sign-in details"}
              </button>
              <button type="button" onClick={onClose} className="rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="mt-gutter-lg flex flex-col gap-gutter-md">
            <label className={labelClass}>
              Full name
              <input value={form.fullName} onChange={(e) => set("fullName", e.target.value)} placeholder="e.g. Neha Iyer" autoComplete="off" className={inputClass} />
              {err("fullName")}
            </label>
            <label className={labelClass}>
              Email (their sign-in)
              <input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="name@clinic.com" autoComplete="off" className={inputClass} />
              {err("email")}
            </label>
            <PhoneField
              id="staff-phone"
              label="Phone number"
              hint="Required. Choose the country first."
              country={form.phoneCountry}
              national={form.phone}
              onCountry={(c) => set("phoneCountry", c)}
              onNational={(v) => set("phone", v)}
              error={errors.phone}
            />
            <label className={labelClass}>
              Role
              <select value={form.role} onChange={(e) => chooseRole(e.target.value)} className={inputClass}>
                {roleOptions.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
              {err("role")}
            </label>
            <AccessPicker
              idPrefix="add-staff"
              role={form.role}
              customRoleId={form.customRoleId}
              permissions={form.permissions}
              customRoles={customRoles}
              basicRoles={basicRoles}
              viewerPermissions={viewerPermissions}
              locked={roleLocked}
              onCustomRole={(id, perms) => setForm((f) => ({ ...f, customRoleId: id, permissions: perms }))}
              onPermissions={(next) => setForm((f) => ({ ...f, customRoleId: null, permissions: next }))}
            />
            {err("permissions")}
            {err("customRoleId")}
            {form.role === "DOCTOR" ? (
              <label className={labelClass}>
                Speciality
                <input value={form.speciality} onChange={(e) => set("speciality", e.target.value)} placeholder="e.g. General medicine" className={inputClass} />
                {err("speciality")}
              </label>
            ) : (
              <label className={labelClass}>
                Department (optional)
                <input value={form.department} onChange={(e) => set("department", e.target.value)} placeholder="e.g. Front desk" className={inputClass} />
                {err("department")}
              </label>
            )}
            <div className="flex flex-col gap-1">
              <label htmlFor="staff-password" className="font-label text-label-lg text-on-surface">
                First password
              </label>
              <div className="flex gap-gutter-sm">
                <input
                  id="staff-password"
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={(e) => set("password", e.target.value)}
                  autoComplete="new-password"
                  className={inputClass}
                />
                <button type="button" onClick={() => setShowPassword((v) => !v)} className="shrink-0 rounded-sm border border-outline-variant px-gutter-md font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  set("password", suggestPassword());
                  setShowPassword(true);
                }}
                className="w-fit font-label text-label-md text-primary underline underline-offset-4"
              >
                Suggest a strong password
              </button>
              <ul className="mt-1 grid grid-cols-1 gap-x-gutter-md gap-y-0.5 sm:grid-cols-2">
                {passwordRules.map((rule) => {
                  const met = rule.test(form.password);
                  return (
                    <li key={rule.id} className={`flex items-center gap-1 font-body text-body-sm ${met ? "text-success" : "text-on-surface-variant"}`}>
                      <Icon name={met ? "check_circle" : "close"} className="text-title-md" />
                      {rule.label}
                    </li>
                  );
                })}
              </ul>
              {err("password")}
            </div>
            <div className="mt-gutter-sm flex justify-end gap-gutter-sm">
              <button type="button" onClick={onClose} className="rounded-full border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-60">
                {saving ? "Adding…" : "Add team member"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

const NETWORK_ERROR = "Oops, looks like your internet is not working. Check the connection and try again.";

/**
 * Changes a team member's name, phone, role, department, speciality and access. Their email is their sign-in, and the
 * password is theirs to change, so neither is offered here. The owner's role cannot be changed, and only the owner
 * can change an administrator. Owners and administrators always keep every permission.
 */
function EditStaffDialog({
  basicRoles,
  member,
  onClose,
  onSaved,
  customRoles,
  isOwner,
  viewerPermissions,
}: {
  member: StaffMemberRow;
  onClose: () => void;
  onSaved: (message: string) => void;
  customRoles: CustomRoleRow[];
  basicRoles: BasicRolePresets;
  isOwner: boolean;
  viewerPermissions: readonly string[];
}) {
  const phone = splitPhone(member.phone);
  const roleLocked = member.role === "OWNER";
  const adminFixed = member.role === "ADMIN" && !isOwner;
  const [form, setForm] = useState<StaffDetailsInput>({
    fullName: member.name,
    phoneCountry: phone.country,
    phone: phone.national,
    role: member.role,
    speciality: member.speciality ?? "",
    department: member.department ?? "",
    customRoleId: member.customRoleId,
    permissions: member.permissions,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const set = <K extends keyof StaffDetailsInput>(key: K, value: StaffDetailsInput[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  };

  // Changing the role moves to that role's starting permissions, unless a custom role is in use.
  const chooseRole = (role: string) => {
    setForm((f) => ({
      ...f,
      role,
      customRoleId: role === "ADMIN" ? null : f.customRoleId,
      permissions: role === "ADMIN" || !f.customRoleId ? presetFor(role, basicRoles) : f.permissions,
    }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateStaffDetails(form, roleLocked);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/staff/${member.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (res.ok) {
        onSaved(`${form.fullName.trim()}'s details are saved.`);
        return;
      }
      if (body?.fieldErrors) setErrors(body.fieldErrors);
      toast.error(body?.error ?? "Could not save the changes. Try again.");
    } catch {
      toast.error(NETWORK_ERROR);
    } finally {
      setSaving(false);
    }
  };

  const err = (key: keyof StaffDetailsInput) =>
    errors[key] ? <span className="font-body text-body-sm font-normal text-error">{errors[key]}</span> : null;

  const roleOptions = INVITABLE_ROLES.filter((r) => r !== "ADMIN" || isOwner);
  // Owners and administrators keep every permission, so their boxes stay fixed while they hold the role.
  const accessLocked = roleLocked || form.role === "ADMIN" || adminFixed;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-gutter-md" role="dialog" aria-modal="true" aria-labelledby="edit-staff-title">
      <div className="saas-shadow flex max-h-[92vh] w-full max-w-lg flex-col overflow-y-auto rounded-xl border border-outline-variant bg-surface p-gutter-xl">
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 id="edit-staff-title" className="font-headline text-headline-md text-on-surface">
              Edit team member
            </h2>
            <p className="mt-1 font-body text-body-sm text-on-surface-variant">Their password is theirs to change, so it is not shown here.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex h-9 w-9 items-center justify-center rounded-sm bg-surface-container-low text-on-surface hover:bg-surface-container">
            <Icon name="close" className="text-title-md" />
          </button>
        </div>

        <form onSubmit={submit} noValidate className="mt-gutter-lg flex flex-col gap-gutter-md">
          <label className={labelClass}>
            Full name
            <input value={form.fullName} onChange={(e) => set("fullName", e.target.value)} autoComplete="off" className={inputClass} />
            {err("fullName")}
          </label>
          <div className={labelClass}>
            Email (their sign-in)
            <input value={member.email} readOnly disabled className={`${inputClass} opacity-70`} />
            <span className="font-body text-body-sm font-normal text-on-surface-variant">The sign-in email cannot be changed here.</span>
          </div>
          <PhoneField
            id="edit-staff-phone"
            label="Phone number"
            hint="Required. Choose the country first."
            country={form.phoneCountry}
            national={form.phone}
            onCountry={(c) => set("phoneCountry", c)}
            onNational={(v) => set("phone", v)}
            error={errors.phone}
          />
          <label className={labelClass}>
            Role
            {roleLocked || adminFixed ? (
              <select value={member.role} disabled className={inputClass}>
                <option value={member.role}>{ROLE_LABELS[member.role]}</option>
              </select>
            ) : (
              <select value={form.role} onChange={(e) => chooseRole(e.target.value)} className={inputClass}>
                {roleOptions.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            )}
            {adminFixed && <span className="font-body text-body-sm font-normal text-on-surface-variant">Only the clinic owner can change an administrator.</span>}
            {err("role")}
          </label>
          {roleLocked ? (
            <p className="rounded-sm bg-surface-container-low px-gutter-md py-2 font-body text-body-sm text-on-surface-variant">
              The clinic owner has every permission, and it cannot be reduced.
            </p>
          ) : (
            <AccessPicker
              idPrefix="edit-staff"
              role={form.role}
              customRoleId={form.customRoleId}
              permissions={form.permissions}
              customRoles={customRoles}
              basicRoles={basicRoles}
              viewerPermissions={viewerPermissions}
              locked={accessLocked}
              onCustomRole={(id, perms) => setForm((f) => ({ ...f, customRoleId: id, permissions: perms }))}
              onPermissions={(next) => setForm((f) => ({ ...f, customRoleId: null, permissions: next }))}
            />
          )}
          {err("permissions")}
          {err("customRoleId")}
          {form.role === "DOCTOR" && !roleLocked ? (
            <label className={labelClass}>
              Speciality
              <input value={form.speciality} onChange={(e) => set("speciality", e.target.value)} placeholder="e.g. General medicine" className={inputClass} />
              {err("speciality")}
            </label>
          ) : (
            <label className={labelClass}>
              Department (optional)
              <input value={form.department} onChange={(e) => set("department", e.target.value)} placeholder="e.g. Front desk" className={inputClass} />
              {err("department")}
            </label>
          )}
          <div className="mt-gutter-sm flex justify-end gap-gutter-sm">
            <button type="button" onClick={onClose} className="rounded-full border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-60">
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Removes a team member from the clinic after a confirmation. Their sign-in stays, so they cannot use it to
 * open this clinic. The server refuses when they have visits, bills or notes on record.
 */
function RemoveStaffDialog({ member, onClose, onRemoved }: { member: StaffMemberRow; onClose: () => void; onRemoved: (message: string) => void }) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const remove = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/staff/${member.id}`, { method: "DELETE", cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(body?.error ?? "Could not remove this person. Try again.");
        return;
      }
      onRemoved(`${member.name} is removed from the team.`);
    } catch {
      toast.error(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-gutter-md" role="dialog" aria-modal="true" aria-labelledby="remove-staff-title">
      <div className="saas-shadow flex w-full max-w-md flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface p-gutter-xl">
        <h2 id="remove-staff-title" className="font-headline text-headline-md text-on-surface">
          Remove {member.name} from the team?
        </h2>
        <p className="font-body text-body-md text-on-surface-variant">
          They lose access to this clinic straight away. Their sign-in stays, so it cannot be used to open this clinic. If they may come back, deactivate them instead.
        </p>
        <div className="flex justify-end gap-gutter-sm">
          <button type="button" onClick={onClose} className="rounded-full border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
            Cancel
          </button>
          <button type="button" onClick={remove} disabled={busy} className="rounded-full bg-error px-gutter-lg py-2.5 font-label text-label-lg text-on-error hover:opacity-90 disabled:opacity-60">
            {busy ? "Removing…" : "Remove from team"}
          </button>
        </div>
      </div>
    </div>
  );
}
