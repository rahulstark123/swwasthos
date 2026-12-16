"use client";

import Link from "next/link";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Badge, Card, CardHeader, Icon } from "@/components/app/ui";
import { addDays } from "@/components/app/patient/clinical-helpers";
import { formatClinicDate } from "@/lib/date-format";
import type { PortalAppointment } from "@/lib/portal-data";
import { useToast } from "@/components/toast";

const statusBadge = {
  confirmed: { tone: "success", label: "Confirmed" },
  requested: { tone: "warning", label: "Waiting for clinic to confirm" },
  payment_due: { tone: "warning", label: "Payment pending" },
  completed: { tone: "neutral", label: "Completed" },
  missed: { tone: "error", label: "Missed" },
  cancelled: { tone: "neutral", label: "Cancelled" },
} as const;

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
const label = "flex flex-col gap-1 font-label text-label-lg text-on-surface";

type Doctor = { id: string; name: string; speciality: string };
type Draft = { doctorId: string; date: string; slot: "Morning" | "Afternoon" | "Evening"; reason: string };

function RequestDialog({
  initialReason,
  clinicName,
  todayISO,
  doctors,
  onClose,
  onSubmit,
}: {
  initialReason: string;
  clinicName: string;
  todayISO: string;
  doctors: Doctor[];
  onClose: () => void;
  onSubmit: (d: Draft) => void;
}) {
  const [draft, setDraft] = useState<Draft>({ doctorId: doctors[0]?.id ?? "", date: addDays(todayISO, 1), slot: "Morning", reason: initialReason });
  const firstRef = useRef<HTMLSelectElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    firstRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(draft);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 sm:items-center sm:p-gutter-md">
      <div role="dialog" aria-modal="true" aria-labelledby="req-title" className="saas-shadow w-full max-w-md rounded-t-xl border border-outline-variant bg-surface p-gutter-xl sm:rounded-xl">
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 id="req-title" className="font-headline text-headline-md text-on-surface">Request an appointment</h2>
            <p className="mt-1 font-body text-body-sm text-on-surface-variant">{clinicName} will confirm a time with you.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex h-9 w-9 items-center justify-center rounded-sm bg-surface-container-low text-on-surface hover:bg-surface-container">
            <Icon name="close" className="text-title-md" />
          </button>
        </div>
        <form onSubmit={submit} className="mt-gutter-lg flex flex-col gap-gutter-md">
          <label className={label}>
            Doctor
            <select ref={firstRef} value={draft.doctorId} onChange={(e) => setDraft({ ...draft, doctorId: e.target.value })} className={input}>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} · {d.speciality}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Preferred date
            <input type="date" required min={addDays(todayISO, 1)} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} className={input} />
          </label>
          <fieldset className="flex flex-col gap-1">
            <legend className="font-label text-label-lg text-on-surface">Preferred time</legend>
            <div className="mt-1 grid grid-cols-3 gap-gutter-sm">
              {(["Morning", "Afternoon", "Evening"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={draft.slot === s}
                  onClick={() => setDraft({ ...draft, slot: s })}
                  className={`rounded-sm py-2 font-label text-label-lg ${draft.slot === s ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface"}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </fieldset>
          <label className={label}>
            Reason for visit
            <textarea rows={3} required value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} placeholder="e.g. Blood pressure check" className={`${input} resize-y`} />
          </label>
          <p className="rounded-sm bg-surface-container-low px-gutter-md py-2 font-body text-body-sm text-on-surface-variant">
            If you feel very unwell or it is an emergency, do not wait for an appointment. Call your local emergency number.
          </p>
          <div className="flex justify-end gap-gutter-sm">
            <button type="button" onClick={onClose} className="rounded-full border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
              Cancel
            </button>
            <button type="submit" className="rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
              Send request
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AppointmentRow({ a, action, dateFormat }: { a: PortalAppointment; action?: ReactNode; dateFormat: string }) {
  const s = statusBadge[a.status];
  return (
    <li className="flex flex-col gap-gutter-sm px-gutter-lg py-gutter-md sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-gutter-md">
        <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-sm bg-soft-mint text-on-soft-mint">
          <span className="font-label text-label-sm uppercase">{new Date(`${a.date}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}</span>
          <span className="font-title text-title-md leading-none tabular-nums">{Number(a.date.slice(8, 10))}</span>
        </span>
        <div>
          <p className="font-label text-label-lg text-on-surface">
            {formatClinicDate(a.date, dateFormat)} · {a.time}
          </p>
          <p className="font-body text-body-md text-on-surface">{a.reason}</p>
          <p className="font-body text-body-sm text-on-surface-variant">
            {a.doctorName}, {a.speciality}
            {a.outletName ? ` · ${a.outletName}` : ""}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-gutter-sm sm:justify-end">
        <Badge tone={s.tone}>{s.label}</Badge>
        {action}
      </div>
    </li>
  );
}

export default function AppointmentsView({
  clinicName,
  bookingSlug,
  todayISO,
  doctors,
  upcoming,
  past,
  dateFormat,
}: {
  clinicName: string;
  bookingSlug: string | null;
  todayISO: string;
  doctors: Doctor[];
  upcoming: PortalAppointment[];
  past: PortalAppointment[];
  /** The clinic's date format. */
  dateFormat: string;
}) {
  const [items, setItems] = useState(upcoming);
  const [dialog, setDialog] = useState<{ reason: string } | null>(null);
  const toast = useToast();

  // The request is saved and the clinic is alerted. It shows as waiting until the clinic confirms it.
  const submit = async (d: Draft) => {
    const res = await fetch("/api/portal/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ doctorId: d.doctorId, date: d.date, slot: d.slot, reason: d.reason }),
    });
    const data = (await res.json().catch(() => null)) as { id?: string; error?: string } | null;
    if (!res.ok || !data?.id) {
      toast.error(data?.error ?? "We could not send your request. Please try again.");
      return;
    }
    const doctor = doctors.find((x) => x.id === d.doctorId);
    const req: PortalAppointment = {
      id: data.id,
      date: d.date,
      time: d.slot,
      doctorName: doctor?.name ?? "",
      speciality: doctor?.speciality ?? "",
      outletName: null,
      reason: d.reason.trim(),
      status: "requested",
    };
    setItems((list) => [...list, req].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)));
    setDialog(null);
    toast.success(`Request sent to ${clinicName} for ${formatClinicDate(d.date, dateFormat)} (${d.slot.toLowerCase()}). The clinic will confirm it.`);
  };

  return (
    <>
      <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">Appointments</h1>
          <p className="font-body text-body-md text-on-surface-variant">Your visits with {clinicName}.</p>
        </div>
        {bookingSlug && (
          <Link href={`/book/${bookingSlug}`} className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-gutter-lg py-3 font-label text-label-lg text-on-primary hover:bg-primary-hover">
            <Icon name="add" className="text-title-md" />
            Book an appointment
          </Link>
        )}
      </div>

      <Card>
        <CardHeader title="Upcoming" />
        {items.length === 0 ? (
          <p className="p-gutter-lg font-body text-body-md text-on-surface-variant">No upcoming appointments.</p>
        ) : (
          <ul className="divide-y divide-outline-variant">
            {items.map((a) => (
              <AppointmentRow
                key={a.id}
                a={a}
                dateFormat={dateFormat}
                action={
                  <button
                    type="button"
                    onClick={() => setDialog({ reason: `Change my appointment on ${formatClinicDate(a.date, dateFormat)}` })}
                    className="rounded-full border border-outline-variant bg-surface px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low"
                  >
                    Request a change
                  </button>
                }
              />
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader title="Past visits" />
        {past.length === 0 ? (
          <p className="p-gutter-lg font-body text-body-md text-on-surface-variant">No past visits yet.</p>
        ) : (
          <ul className="divide-y divide-outline-variant">
            {past.map((a) => (
              <AppointmentRow key={a.id} a={a} dateFormat={dateFormat} />
            ))}
          </ul>
        )}
      </Card>

      {dialog && (
        <RequestDialog
          initialReason={dialog.reason}
          clinicName={clinicName}
          todayISO={todayISO}
          doctors={doctors}
          onClose={() => setDialog(null)}
          onSubmit={submit}
        />
      )}
    </>
  );
}
