"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "./ui";
import PatientPicker, { type PickedPatient } from "./patient-picker";
import type { QueueDoctor, ScheduledRow } from "@/lib/queue-types";
import { useDateFormatter } from "./workspace-context";
import { useToast } from "@/components/toast";

export type QueueDialogMode = { kind: "walk-in" } | { kind: "check-in"; visit: ScheduledRow };

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";

/**
 * Adds a patient to today's queue. A walk-in is any patient already in the clinic, picked from the list.
 * A booked visit with no patient yet (an online booking) is checked in with the patient picked here.
 */
export default function QueueAddDialog({
  outletId,
  serviceDate,
  today,
  mode,
  doctors,
  onClose,
  onDone,
}: {
  outletId: string;
  /** The queue date the token is for, YYYY-MM-DD. */
  serviceDate: string;
  today: string;
  mode: QueueDialogMode;
  doctors: QueueDoctor[];
  onClose: () => void;
  onDone: () => void;
}) {
  const isFuture = serviceDate > today;
  const fmtDate = useDateFormatter();
  const dateText = `${new Date(`${serviceDate}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" })}, ${fmtDate(serviceDate)}`;
  const [patient, setPatient] = useState<PickedPatient | null>(null);
  const [doctorId, setDoctorId] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const isWalkIn = mode.kind === "walk-in";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!patient) {
      toast.error("Choose a patient first.");
      return;
    }
    setBusy(true);
    try {
      const body = isWalkIn
        ? { action: "walk-in", outletId, patientId: patient.id, doctorId: doctorId || null, reason, date: serviceDate }
        : { action: "check-in", outletId, appointmentId: mode.visit.appointmentId, patientId: patient.id };
      const res = await fetch("/api/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error ?? "Could not add to the queue. Try again.");
        return;
      }
      toast.success(isWalkIn ? "Added to the queue." : "Checked in and added to the queue.");
      onDone();
    } catch {
      toast.error("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const title = isWalkIn ? (isFuture ? "Get a token for a patient" : "Add a patient to today's queue") : `Check in ${mode.visit.time} visit`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-gutter-md" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="queue-dialog-title" className="card-shadow flex max-h-[90vh] w-full max-w-lg flex-col gap-gutter-md overflow-hidden rounded-lg bg-surface p-gutter-lg">
        <div className="flex items-start justify-between gap-gutter-md">
          <h2 id="queue-dialog-title" className="font-title text-title-lg text-on-surface">
            {title}
          </h2>
          <button type="button" aria-label="Close" disabled={busy} onClick={onClose} className="rounded-sm p-1 text-on-surface-variant hover:bg-surface-container-low disabled:opacity-50">
            <Icon name="close" className="text-title-lg" />
          </button>
        </div>

        {!isWalkIn && (
          <p className="font-body text-body-md text-on-surface-variant">
            This online booking was made as {mode.visit.patientName}. Choose the matching patient from your list to check in.
          </p>
        )}

        {isWalkIn && (
          <p className="rounded-sm bg-soft-mint px-gutter-md py-2 font-body text-body-sm text-on-soft-mint">
            Token for <span className="font-label text-label-lg">{dateText}</span>
            {isFuture ? ". The patient is called in on that day." : "."}
          </p>
        )}

        {/* Fields scroll on short screens; the buttons stay pinned at the bottom of the dialog. */}
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col gap-gutter-md">
          <div className="flex min-h-0 flex-col gap-gutter-md overflow-y-auto pr-1">
          {patient ? (
            <div className="flex items-center justify-between gap-gutter-sm rounded-md border border-primary bg-soft-mint px-gutter-md py-2.5">
              <span className="min-w-0">
                <span className="block truncate font-label text-label-lg text-on-surface">{patient.name}</span>
                <span className="block font-mono text-mono-md text-on-surface-variant">{patient.mrn}</span>
              </span>
              <button type="button" disabled={busy} onClick={() => setPatient(null)} className="font-label text-label-md text-primary underline underline-offset-4 disabled:opacity-50">
                Change
              </button>
            </div>
          ) : (
            <PatientPicker onPick={setPatient} />
          )}

          {isWalkIn && (
            <>
              <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
                Doctor (optional)
                <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className={input}>
                  <option value="">Not chosen yet</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                      {d.speciality ? ` · ${d.speciality}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
                Reason (optional)
                <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Fever, follow-up" maxLength={200} className={input} />
              </label>
            </>
          )}

          </div>

          <div className="flex shrink-0 justify-end gap-gutter-sm border-t border-outline-variant pt-gutter-md">
            <button type="button" disabled={busy} onClick={onClose} className="rounded-full border border-outline-variant px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50">
              Cancel
            </button>
            <button type="submit" disabled={busy || !patient} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50">
              <Icon name={isWalkIn ? "add" : "check"} className="text-title-md" />
              {busy ? "Saving…" : isWalkIn ? "Add to queue" : "Check in"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
