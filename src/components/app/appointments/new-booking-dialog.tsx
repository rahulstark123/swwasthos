"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "../ui";
import { useWorkspace } from "../workspace-context";
import { modeMeta } from "@/components/booking/booking-ui";
import { formatTime12, type VisitMode } from "@/lib/booking-data";
import { clinicTodayISO, DEFAULT_TIME_ZONE } from "@/lib/date-format";
import type { ServicesResponse } from "@/lib/services-shared";
import { OFFLINE_MESSAGE, useApi } from "@/lib/use-api";
import { useToast } from "@/components/toast";

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
const label = "flex flex-col gap-1 font-label text-label-lg text-on-surface";

type Service = ServicesResponse["services"][number];
type Slot = { time: string; startsAt: string };
const API_MODE: Record<VisitMode, "IN_CLINIC" | "VIDEO" | "PHONE"> = { "in-clinic": "IN_CLINIC", video: "VIDEO", phone: "PHONE" };

/**
 * Books a visit for a patient who called or came to the desk. Services, free times and the save all come from
 * the server, so the times offered are the same ones the public booking page would offer.
 */
export default function NewBookingDialog({
  outletId,
  doctorIds,
  onClose,
  onBooked,
}: {
  outletId: string;
  /** The doctors who work at this outlet. Only their services are offered. */
  doctorIds: string[];
  onClose: () => void;
  onBooked: (visit: { patientName: string; date: string; time: string }) => void;
}) {
  const services = useApi<ServicesResponse>("/api/booking-types", 60_000);
  const { load } = useWorkspace();
  const timeZone = load.status === "ready" ? load.data.workspace.timeZone : DEFAULT_TIME_ZONE;
  const today = clinicTodayISO(timeZone);
  const toast = useToast();

  // A service is offered here when its doctor works at this outlet, and its in-clinic option is at this outlet.
  const types: Service[] = (services.data?.services ?? []).filter(
    (s) => s.active && doctorIds.includes(s.providerId) && s.modes.some((m) => m !== "in-clinic" || s.outletIds.includes(outletId)),
  );
  const [pickedType, setPickedType] = useState("");
  const type = types.find((t) => t.id === pickedType) ?? types[0] ?? null;
  const modes: VisitMode[] = type ? type.modes.filter((m) => m !== "in-clinic" || type.outletIds.includes(outletId)) : [];
  const [pickedMode, setPickedMode] = useState<VisitMode>("in-clinic");
  const mode: VisitMode = modes.includes(pickedMode) ? pickedMode : (modes[0] ?? "in-clinic");

  const [date, setDate] = useState(today);
  const [time, setTime] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [slotState, setSlotState] = useState<{ key: string; slots: Slot[]; error: string | null } | null>(null);

  const typeNow = type?.id ?? null;
  const slotKey = typeNow ? `${typeNow}|${mode}|${outletId}|${date}` : "";
  // Free times for the chosen service, mode, outlet and day. A stale answer is ignored via the key.
  useEffect(() => {
    if (!typeNow) return;
    const key = `${typeNow}|${mode}|${outletId}|${date}`;
    let alive = true;
    const query = new URLSearchParams({ typeId: typeNow, mode, outletId, date });
    fetch(`/api/appointments/slots?${query.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json().catch(() => null)) as { slots?: Slot[]; error?: string } | null;
        if (!alive) return;
        setSlotState(res.ok ? { key, slots: body?.slots ?? [], error: null } : { key, slots: [], error: body?.error ?? "Could not load the free times." });
      })
      .catch(() => {
        if (alive) setSlotState({ key, slots: [], error: OFFLINE_MESSAGE });
      });
    return () => {
      alive = false;
    };
  }, [typeNow, mode, outletId, date]);

  const current = slotState && slotState.key === slotKey ? slotState : null;
  const slots = current?.slots ?? [];
  const slot = slots.find((s) => s.time === time) ?? null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!type || !slot) return;
    setBusy(true);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctorId: type.providerId,
          outletId: mode === "in-clinic" ? outletId : null,
          bookingTypeId: type.id,
          mode: API_MODE[mode],
          startsAt: slot.startsAt,
          durationMin: type.durationMin,
          guestName: name.trim(),
          guestEmail: email.trim(),
          guestPhone: phone.trim(),
          phoneCountry: "IN",
        }),
        cache: "no-store",
      });
      const body = (await res.json().catch(() => null)) as { error?: string; fieldErrors?: Record<string, string> } | null;
      if (!res.ok) {
        const firstFieldError = body?.fieldErrors ? Object.values(body.fieldErrors)[0] : undefined;
        toast.error(firstFieldError ?? body?.error ?? "The visit could not be booked. Try again.");
        return;
      }
      onBooked({ patientName: name.trim(), date, time });
    } catch {
      toast.error(OFFLINE_MESSAGE);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 sm:items-center sm:p-gutter-md">
      <div role="dialog" aria-modal="true" aria-labelledby="nb-title" className="saas-shadow max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-xl border border-outline-variant bg-surface p-gutter-xl sm:rounded-xl">
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 id="nb-title" className="font-headline text-headline-md text-on-surface">New booking</h2>
            <p className="mt-1 font-body text-body-sm text-on-surface-variant">For a patient booking by phone or at the front desk.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex h-9 w-9 items-center justify-center rounded-sm bg-surface-container-low text-on-surface hover:bg-surface-container">
            <Icon name="close" className="text-title-md" />
          </button>
        </div>

        {services.error && !services.data ? (
          <p role="alert" className="mt-gutter-lg rounded-sm bg-error-container px-gutter-md py-2 font-body text-body-sm text-on-error-container">{services.error}</p>
        ) : !services.data ? (
          <p role="status" className="mt-gutter-lg font-body text-body-md text-on-surface-variant">Loading services…</p>
        ) : types.length === 0 ? (
          <p className="mt-gutter-lg rounded-sm bg-surface-container-low px-gutter-md py-3 font-body text-body-sm text-on-surface-variant">
            No services are set up for this outlet yet. Add one in Booking types, and make sure its doctor works here.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-gutter-lg flex flex-col gap-gutter-md">
            <label className={label}>
              Service
              <select
                value={type?.id ?? ""}
                onChange={(e) => {
                  setPickedType(e.target.value);
                  setPickedMode("in-clinic");
                  setTime("");
                }}
                className={input}
              >
                {types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} · {t.durationMin} min · {t.providerName}
                  </option>
                ))}
              </select>
            </label>

            {type && (
              <fieldset className="flex flex-col gap-1">
                <legend className="font-label text-label-lg text-on-surface">How it happens</legend>
                <div className="mt-1 flex flex-wrap gap-gutter-sm">
                  {modes.map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={mode === m}
                      onClick={() => {
                        setPickedMode(m);
                        setTime("");
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-gutter-md py-1.5 font-label text-label-lg ${mode === m ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant"}`}
                    >
                      <Icon name={modeMeta[m].icon} className="text-title-md" />
                      {modeMeta[m].label}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            <label className={label}>
              Date
              <input
                type="date"
                min={today}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setTime("");
                }}
                className={input}
              />
            </label>

            <div className="flex flex-col gap-1">
              <span className="font-label text-label-lg text-on-surface">Time</span>
              {!current ? (
                <p className="rounded-sm bg-surface-container-low px-gutter-md py-2 font-body text-body-sm text-on-surface-variant">Checking free times…</p>
              ) : current.error ? (
                <p role="alert" className="rounded-sm bg-error-container px-gutter-md py-2 font-body text-body-sm text-on-error-container">{current.error}</p>
              ) : slots.length === 0 ? (
                <p className="rounded-sm bg-surface-container-low px-gutter-md py-2 font-body text-body-sm text-on-surface-variant">No free slots on this day. Try another date.</p>
              ) : (
                <div className="grid grid-cols-3 gap-gutter-sm sm:grid-cols-4">
                  {slots.map((s) => (
                    <button
                      key={s.time}
                      type="button"
                      aria-pressed={time === s.time}
                      onClick={() => setTime(s.time)}
                      className={`rounded-sm py-2 font-label text-label-lg tabular-nums ${time === s.time ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface hover:border-primary"}`}
                    >
                      {formatTime12(s.time)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <label className={label}>
              Patient name
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" maxLength={80} className={input} />
            </label>
            <label className={label}>
              Mobile number
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="For reminders (optional)" className={input} />
            </label>
            <label className={label}>
              Patient email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="For the confirmation (optional)" className={input} />
            </label>

            <div className="flex justify-end gap-gutter-sm">
              <button type="button" onClick={onClose} className="rounded-full border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                Cancel
              </button>
              <button type="submit" disabled={!slot || !name.trim() || busy} className="rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50">
                {busy ? "Booking…" : `Book ${slot ? formatTime12(slot.time) : "slot"}`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
