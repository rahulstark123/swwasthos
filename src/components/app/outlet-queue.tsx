"use client";

import { useState } from "react";
import { invalidateApi, useApi } from "@/lib/use-api";
import QueueBoard from "./queue-board";
import QueueAddDialog, { type QueueDialogMode } from "./queue-add-dialog";
import { Badge, Icon } from "./ui";
import { useCurrentOutlet } from "./outlet-switcher";
import type { QueueStatusKey, QueueView, ScheduledRow } from "@/lib/queue-types";

const JSON_HEADERS = { "Content-Type": "application/json" };
const input =
  "rounded-sm border border-outline bg-surface px-gutter-md py-2 font-body text-body-md text-on-surface focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";

const dateLabel = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/**
 * The queue for the selected outlet and date. Today is the default. Future dates show the tokens
 * already issued and the visits booked for that day. Past dates are not shown.
 */
export default function OutletQueue() {
  const outlet = useCurrentOutlet();
  const outletId = outlet.id;
  const [date, setDate] = useState(""); // "" means today
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<QueueDialogMode | null>(null);

  // One outlet's queue for one date (empty means today), through the shared cache. reload() runs after
  // every change, so the board always shows what was saved.
  const params = new URLSearchParams({ outletId });
  if (date) params.set("date", date);
  const { data: view, error: loadError, reload } = useApi<QueueView>(`/api/queue?${params.toString()}`, 10_000);

  /** After a change: reload this board, and mark the dashboard's numbers out of date. */
  const refresh = async () => {
    invalidateApi("/api/dashboard");
    await reload();
  };

  const move = async (id: string, next: QueueStatusKey) => {
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/queue/${id}`, { method: "PATCH", headers: JSON_HEADERS, body: JSON.stringify({ status: next }), cache: "no-store" });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setNotice(body?.error ?? "Could not update this patient. Try again.");
      }
    } catch {
      setNotice("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setBusyId(null);
    }
    await refresh();
  };

  const checkIn = async (visit: ScheduledRow) => {
    setBusyId(visit.appointmentId);
    setNotice(null);
    try {
      const res = await fetch("/api/queue", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({ action: "check-in", outletId, appointmentId: visit.appointmentId }),
        cache: "no-store",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setNotice(body?.error ?? "Could not check this visit in. Try again.");
      }
    } catch {
      setNotice("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setBusyId(null);
    }
    await refresh();
  };

  if (!view || view.outlet.id !== outletId) {
    return loadError ? (
      <div role="alert" className="rounded-lg border border-outline-variant bg-surface p-gutter-lg font-body text-body-md text-on-surface">
        {loadError}
      </div>
    ) : (
      <p role="status" className="font-body text-body-md text-on-surface-variant">
        Loading the queue…
      </p>
    );
  }

  const isToday = view.serviceDate === view.today;
  const waitingCount = view.entries.filter((e) => e.status !== "done").length;

  return (
    <>
      <div className="flex flex-col gap-gutter-md lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-gutter-sm">
          <p className="flex items-center gap-2 font-body text-body-md text-on-surface-variant">
            <Icon name="storefront" className="text-title-md text-primary" />
            {outlet.name}, {outlet.branch}
          </p>
          <p className="font-title text-title-md text-on-surface">
            {dateLabel(view.serviceDate)}
            {isToday ? " · Today" : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-gutter-sm">
          <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
            Queue date
            <input
              type="date"
              value={view.serviceDate}
              min={view.today}
              max={view.maxDate}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className={input}
            />
          </label>
          {!isToday && (
            <button type="button" onClick={() => setDate("")} className="rounded-sm border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
              Back to today
            </button>
          )}
          <button
            type="button"
            onClick={() => setDialog({ kind: "walk-in" })}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover"
          >
            <Icon name="add" className="text-title-md" />
            {isToday ? "Add patient" : "Get a token"}
          </button>
        </div>
      </div>

      {!isToday && (
        <p className="rounded-sm bg-surface-container-low px-gutter-md py-2 font-body text-body-sm text-on-surface-variant">
          You are viewing a future date. Tokens issued here are called in on that day. Visits are checked in on the day they are booked for.
        </p>
      )}
      {isToday && waitingCount === 0 && <p className="font-body text-body-sm text-on-surface-variant">No patients waiting.</p>}

      {notice && (
        <p role="alert" className="rounded-sm bg-error-container px-gutter-md py-2 font-body text-body-sm text-on-error-container">
          {notice}
        </p>
      )}
      {loadError && (
        <p role="alert" className="font-body text-body-sm text-error">
          {loadError}
        </p>
      )}

      <section aria-labelledby="booked-heading" className="card-shadow flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface p-gutter-lg">
        <header className="flex items-center justify-between">
          <h2 id="booked-heading" className="font-title text-title-md text-on-surface">
            {isToday ? "Booked for today" : "Booked for this day"}
          </h2>
          <Badge tone="neutral">{view.scheduled.length}</Badge>
        </header>
        {view.scheduled.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">No visits are booked here for this day.</p>
        ) : (
          <ul className="divide-y divide-outline-variant">
            {view.scheduled.map((v) => {
              const busy = busyId === v.appointmentId;
              return (
                <li key={v.appointmentId} className="flex flex-col gap-gutter-sm py-gutter-sm sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-label text-label-lg text-on-surface">
                      <span className="tabular-nums">{v.time}</span> · {v.patientName}
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {[v.doctorName, v.visitType].filter(Boolean).join(" · ")}
                      {v.status === "PENDING_APPROVAL" ? " · Awaiting approval" : ""}
                      {!v.patientId ? " · Online booking, no patient yet" : ""}
                    </p>
                  </div>
                  {!isToday ? (
                    <p className="font-body text-body-sm text-on-surface-variant">Check in on the day</p>
                  ) : v.patientId ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => checkIn(v)}
                      className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-sm bg-primary px-gutter-md py-1.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50 sm:self-auto"
                    >
                      <Icon name="check" className="text-title-md" />
                      {busy ? "Checking in…" : "Check in"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDialog({ kind: "check-in", visit: v })}
                      className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-sm border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50 sm:self-auto"
                    >
                      Choose patient and check in
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <QueueBoard entries={view.entries} busyId={busyId} onMove={move} canAct={isToday} />

      {dialog && (
        <QueueAddDialog
          outletId={outletId}
          serviceDate={view.serviceDate}
          today={view.today}
          mode={dialog}
          doctors={view.doctors}
          onClose={() => setDialog(null)}
          onDone={() => {
            setDialog(null);
            void refresh();
          }}
        />
      )}
    </>
  );
}
