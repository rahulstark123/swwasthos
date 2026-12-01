"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Badge, Icon } from "../ui";
import { useCurrentOutlet } from "../outlet-switcher";
import { ModeBadge, modeMeta } from "@/components/booking/booking-ui";
import { bookingTypes as seedTypes, doctorName, type BookingType, type VisitMode } from "@/lib/booking-data";
import { doctors, formatINR, outlets } from "@/lib/mock-data";
import { useBookingSlug } from "../workspace-context";

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
const label = "flex flex-col gap-1 font-label text-label-lg text-on-surface";
const allModes: VisitMode[] = ["in-clinic", "video", "phone"];

/** The full public link to the clinic's booking page, optionally with a query such as "?type=bt1". */
export const bookingLink = (slug: string, params = "") => {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/book/${slug}${params}`;
};

function NewTypeDialog({ doctorIds, nextId, onClose, onAdd }: { doctorIds: string[]; nextId: string; onClose: () => void; onAdd: (t: BookingType) => void }) {
  const [doctorId, setDoctorId] = useState(doctorIds[0] ?? "");
  const doctorOutlets = outlets.filter((o) => o.doctorIds.includes(doctorId));
  const [form, setForm] = useState({ name: "", description: "", durationMin: 15, price: 500, modes: ["in-clinic"] as VisitMode[], outletIds: doctorOutlets.map((o) => o.id), requiresApproval: false });

  const toggleMode = (m: VisitMode) => setForm((f) => ({ ...f, modes: f.modes.includes(m) ? f.modes.filter((x) => x !== m) : [...f.modes, m] }));
  const toggleOutlet = (id: string) => setForm((f) => ({ ...f, outletIds: f.outletIds.includes(id) ? f.outletIds.filter((x) => x !== id) : [...f.outletIds, id] }));
  const inClinicNeedsOutlet = form.modes.includes("in-clinic") && form.outletIds.filter((id) => doctorOutlets.some((o) => o.id === id)).length === 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onAdd({
      id: nextId,
      name: form.name.trim(),
      description: form.description.trim(),
      durationMin: form.durationMin,
      modes: form.modes,
      doctorId,
      outletIds: form.outletIds.filter((id) => doctorOutlets.some((o) => o.id === id)),
      price: form.price,
      requiresApproval: form.requiresApproval,
      active: true,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 sm:items-center sm:p-gutter-md">
      <div role="dialog" aria-modal="true" aria-labelledby="nt-title" className="saas-shadow max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-xl border border-outline-variant bg-surface p-gutter-xl sm:rounded-xl">
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 id="nt-title" className="font-headline text-headline-md text-on-surface">New booking type</h2>
            <p className="mt-1 font-body text-body-sm text-on-surface-variant">A service patients can book online, like a consultation or follow-up.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex h-9 w-9 items-center justify-center rounded-sm bg-surface-container-low text-on-surface hover:bg-surface-container">
            <Icon name="close" className="text-title-md" />
          </button>
        </div>
        <form onSubmit={submit} className="mt-gutter-lg flex flex-col gap-gutter-md">
          <label className={label}>
            Name
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Diabetes review" className={input} />
          </label>
          <label className={label}>
            Short description for patients
            <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g. Sugar levels, medicines and diet" className={input} />
          </label>
          <label className={label}>
            Doctor
            <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className={input}>
              {doctors
                .filter((d) => doctorIds.includes(d.id))
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-gutter-md">
            <label className={label}>
              Duration
              <select value={form.durationMin} onChange={(e) => setForm({ ...form, durationMin: Number(e.target.value) })} className={input}>
                {[10, 15, 20, 30, 45, 60].map((m) => (
                  <option key={m} value={m}>
                    {m} minutes
                  </option>
                ))}
              </select>
            </label>
            <label className={label}>
              Fee
              <input type="number" min={0} step={50} value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} className={input} />
            </label>
          </div>
          <fieldset className="flex flex-col gap-1">
            <legend className="font-label text-label-lg text-on-surface">How patients can attend</legend>
            <div className="mt-1 flex flex-wrap gap-gutter-sm">
              {allModes.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={form.modes.includes(m)}
                  onClick={() => toggleMode(m)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-gutter-md py-1.5 font-label text-label-lg ${form.modes.includes(m) ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant"}`}
                >
                  <Icon name={modeMeta[m].icon} className="text-title-md" />
                  {modeMeta[m].label}
                </button>
              ))}
            </div>
          </fieldset>
          {form.modes.includes("in-clinic") && (
            <fieldset className="flex flex-col gap-1">
              <legend className="font-label text-label-lg text-on-surface">In-clinic visits at</legend>
              <div className="mt-1 flex flex-col gap-1">
                {doctorOutlets.map((o) => (
                  <label key={o.id} className="flex items-center gap-gutter-sm font-body text-body-md text-on-surface">
                    <input type="checkbox" checked={form.outletIds.includes(o.id)} onChange={() => toggleOutlet(o.id)} className="h-4 w-4 rounded-sm border-outline text-primary focus:ring-[3px] focus:ring-emerald/20" />
                    {o.name}, {o.branch}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <label className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
            <input type="checkbox" checked={form.requiresApproval} onChange={(e) => setForm({ ...form, requiresApproval: e.target.checked })} className="mt-1 h-4 w-4 rounded-sm border-outline text-primary focus:ring-[3px] focus:ring-emerald/20" />
            <span>
              Clinic approves each booking first
              <span className="block font-body text-body-sm text-on-surface-variant">Useful for procedures that need a prior consultation.</span>
            </span>
          </label>
          <div className="flex justify-end gap-gutter-sm">
            <button type="button" onClick={onClose} className="rounded-sm border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
              Cancel
            </button>
            <button type="submit" disabled={!form.name.trim() || form.modes.length === 0 || inClinicNeedsOutlet} className="rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50">
              Create booking type
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function BookingTypesTab() {
  const outlet = useCurrentOutlet();
  const [types, setTypes] = useState<BookingType[]>(seedTypes);
  const [dialog, setDialog] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const slug = useBookingSlug();
  const visible = types.filter((t) => outlet.doctorIds.includes(t.doctorId));

  const copy = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(id);
      setTimeout(() => setCopied((c) => (c === id ? null : c)), 2000);
    } catch {
      window.prompt("Copy this booking link", url);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="font-body text-body-md text-on-surface-variant">Services patients can book for doctors at {outlet.branch}. Turn one off to hide it from the booking page.</p>
        <button type="button" onClick={() => setDialog(true)} className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm bg-primary px-gutter-md py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover">
          <Icon name="add" className="text-title-md" />
          New booking type
        </button>
      </div>

      <ul className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
        {visible.map((t) => {
          const url = slug ? bookingLink(slug, `?type=${t.id}`) : "";
          return (
            <li key={t.id} className={`card-shadow flex flex-col gap-gutter-md rounded-lg border bg-surface p-gutter-lg ${t.active ? "border-outline-variant" : "border-dashed border-outline-variant opacity-70"}`}>
              <div className="flex items-start justify-between gap-gutter-md">
                <div className="min-w-0">
                  <h3 className="font-title text-title-lg text-on-surface">{t.name}</h3>
                  <p className="font-body text-body-sm text-on-surface-variant">{t.description || "No description"}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={t.active}
                  aria-label={`${t.name} bookable online`}
                  onClick={() => setTypes((list) => list.map((x) => (x.id === t.id ? { ...x, active: !x.active } : x)))}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-state-change ${t.active ? "bg-primary" : "bg-surface-container-high"}`}
                >
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-all duration-state-change ${t.active ? "left-[22px]" : "left-0.5"}`} />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {t.modes.map((m) => (
                  <ModeBadge key={m} mode={m} />
                ))}
                {t.requiresApproval && <Badge tone="warning">Needs approval</Badge>}
              </div>
              <dl className="grid grid-cols-3 gap-gutter-sm font-body text-body-sm">
                <div>
                  <dt className="text-on-surface-variant">Duration</dt>
                  <dd className="font-label text-label-lg text-on-surface">{t.durationMin} min</dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Fee</dt>
                  <dd className="font-label text-label-lg text-on-surface">{formatINR(t.price)}</dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Doctor</dt>
                  <dd className="truncate font-label text-label-lg text-on-surface">{doctorName(t.doctorId)}</dd>
                </div>
              </dl>
              {t.modes.includes("in-clinic") && (
                <p className="flex items-start gap-1.5 font-body text-body-sm text-on-surface-variant">
                  <Icon name="location_on" className="text-title-md" />
                  {t.outletIds.map((id) => outlets.find((o) => o.id === id)?.branch).filter(Boolean).join(", ")}
                </p>
              )}
              <div className="mt-auto flex flex-wrap gap-gutter-sm border-t border-outline-variant pt-gutter-md">
                <button
                  type="button"
                  onClick={() => copy(t.id, url)}
                  disabled={!t.active || !slug}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
                >
                  <Icon name={copied === t.id ? "check" : "link"} className="text-title-md" />
                  {copied === t.id ? "Link copied" : "Copy link"}
                </button>
                {slug && (
                  <Link
                    href={`/book/${slug}?type=${t.id}`}
                    target="_blank"
                    className="inline-flex items-center gap-1.5 rounded-sm border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low"
                  >
                    <Icon name="open_in_new" className="text-title-md" />
                    Preview
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {dialog && (
        <NewTypeDialog
          doctorIds={outlet.doctorIds}
          nextId={`bt${types.length + 1}`}
          onClose={() => setDialog(false)}
          onAdd={(t) => {
            setTypes((list) => [...list, t]);
            setDialog(false);
          }}
        />
      )}
    </div>
  );
}
