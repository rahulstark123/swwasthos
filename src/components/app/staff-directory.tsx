"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Avatar, Badge, Card, CardHeader, Icon } from "./ui";
import { Pagination, usePagination } from "./pagination";
import { Skeleton, SkeletonStats, SkeletonTable } from "./skeleton";
import { INVITABLE_ROLES, type StaffResponse, type StaffRole, type StaffStatus } from "@/lib/staff-types";
import { ROLE_LABELS } from "@/lib/workspace-types";

const statusBadge: Record<StaffStatus, { tone: "success" | "warning" | "neutral"; label: string }> = {
  ACTIVE: { tone: "success", label: "Active" },
  INVITED: { tone: "warning", label: "Invite pending" },
  INACTIVE: { tone: "neutral", label: "Inactive" },
};

const inputClass =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
const labelClass = "flex flex-col gap-1 font-label text-label-lg text-on-surface";

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

type Loaded = { attempt: number; data: StaffResponse | null; error: string | null };

/**
 * The clinic's team, from /api/staff. Owners and administrators can invite people and activate or
 * deactivate team members. Everyone else gets a message instead of the list.
 */
export default function StaffDirectory() {
  const [attempt, setAttempt] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | StaffRole>("all");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Loads the team. A retry shows skeletons; a background refresh keeps the list on screen.
  useEffect(() => {
    const controller = new AbortController();
    const currentAttempt = attempt;
    fetch("/api/staff", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error ?? "Could not load the team. Try again.");
        setLoaded({ attempt: currentAttempt, data: body as StaffResponse, error: null });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setLoaded({ attempt: currentAttempt, data: null, error: err instanceof Error ? err.message : "Could not load the team. Try again." });
      });
    return () => controller.abort();
  }, [attempt, refresh]);

  const current = loaded && loaded.attempt === attempt ? loaded : null;
  const data = current?.data ?? null;
  const members = useMemo(() => data?.members ?? [], [data]);
  const invitations = useMemo(() => data?.invitations ?? [], [data]);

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
    setNotice(null);
    try {
      const res = await fetch(`/api/staff/${membershipId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setNotice(body?.error ?? "Could not change this person's access.");
        return;
      }
      setRefresh((n) => n + 1);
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
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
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

      {notice && (
        <p role="status" className="flex items-center justify-between gap-gutter-md rounded-sm bg-success-container px-gutter-md py-2 font-body text-body-sm text-on-success-container">
          {notice}
          <button type="button" onClick={() => setNotice(null)} className="font-label text-label-md underline underline-offset-4">
            Dismiss
          </button>
        </p>
      )}

      <Card>
        <CardHeader
          title="Team members"
          action={
            data?.canManage ? (
              <button type="button" onClick={() => setInviteOpen(true)} className="inline-flex items-center gap-2 rounded-sm bg-primary px-gutter-md py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover">
                <Icon name="person_add" className="text-title-md" />
                Invite staff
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
                    <Badge tone={s.tone}>{s.label}</Badge>
                    <span className="font-body text-body-sm text-on-surface-variant">Joined {shortDate(p.joinedAt)}</span>
                    {p.canChange && p.status !== "INVITED" && (
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => setStatus(p.id, p.status === "ACTIVE" ? "INACTIVE" : "ACTIVE")}
                        className="inline-flex items-center gap-1.5 rounded-sm border border-outline-variant bg-surface px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
                      >
                        <Icon name={p.status === "ACTIVE" ? "person_off" : "how_to_reg"} className="text-title-md" />
                        {p.status === "ACTIVE" ? "Deactivate" : "Reactivate"}
                      </button>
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
                  <span className="font-body text-body-sm text-on-surface-variant">Expires {shortDate(i.expiresAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {inviteOpen && <InviteDialog onClose={() => setInviteOpen(false)} onInvited={(message) => {
        setInviteOpen(false);
        setNotice(message);
        setRefresh((n) => n + 1);
      }} />}
    </div>
  );
}

function InviteDialog({ onClose, onInvited }: { onClose: () => void; onInvited: (message: string) => void }) {
  const [form, setForm] = useState({ fullName: "", email: "", role: "RECEPTIONIST" as StaffRole, department: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setServerError(null);
    setErrors({});
    try {
      const res = await fetch("/api/staff/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (res.status === 201) {
        onInvited(`Invitation saved for ${form.email}. The email is not sent yet, so they cannot accept it until email delivery is connected.`);
        return;
      }
      if (body?.fieldErrors) setErrors(body.fieldErrors);
      setServerError(body?.error ?? "Could not save the invitation. Try again.");
    } catch {
      setServerError("No connection. Check your internet and try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-gutter-md" role="dialog" aria-modal="true" aria-labelledby="invite-title">
      <div className="saas-shadow w-full max-w-md rounded-xl border border-outline-variant bg-surface p-gutter-xl">
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 id="invite-title" className="font-headline text-headline-md text-on-surface">Invite a team member</h2>
            <p className="mt-1 font-body text-body-sm text-on-surface-variant">They get access only to what their role allows.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex h-9 w-9 items-center justify-center rounded-sm bg-surface-container-low text-on-surface hover:bg-surface-container">
            <Icon name="close" className="text-title-md" />
          </button>
        </div>
        <form onSubmit={submit} noValidate className="mt-gutter-lg flex flex-col gap-gutter-md">
          <label className={labelClass}>
            Full name (optional)
            <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="e.g. Neha Iyer" className={inputClass} />
            {errors.fullName && <span className="font-body text-body-sm text-error">{errors.fullName}</span>}
          </label>
          <label className={labelClass}>
            Work email
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@clinic.com" className={inputClass} />
            {errors.email && <span className="font-body text-body-sm text-error">{errors.email}</span>}
          </label>
          <label className={labelClass}>
            Role
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as StaffRole })} className={inputClass}>
              {INVITABLE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
            {errors.role && <span className="font-body text-body-sm text-error">{errors.role}</span>}
          </label>
          <label className={labelClass}>
            Department (optional)
            <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="e.g. Front desk" className={inputClass} />
            {errors.department && <span className="font-body text-body-sm text-error">{errors.department}</span>}
          </label>
          {serverError && (
            <p role="alert" className="rounded-sm bg-error-container px-gutter-md py-2 font-body text-body-sm text-on-error-container">
              {serverError}
            </p>
          )}
          <div className="mt-gutter-sm flex justify-end gap-gutter-sm">
            <button type="button" onClick={onClose} className="rounded-sm border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-60">
              {saving ? "Saving…" : "Send invite"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
