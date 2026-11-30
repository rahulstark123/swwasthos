"use client";

import { useEffect, useState } from "react";
import { Badge, Icon } from "../ui";
import { Notice } from "./settings-ui";
import { Skeleton } from "../skeleton";
import OutletDialog from "./outlet-dialog";
import type { OutletRow } from "@/lib/outlet-form";

type Message = { tone: "success" | "warning"; text: string };

const LOAD_FAILED = "Could not load locations. Check your connection and try again.";

/**
 * The clinic's locations. Loads from the server, and lets owners and administrators add, edit,
 * archive and restore them. Everyone else sees the list read-only.
 */
export default function OutletSettings() {
  const [outlets, setOutlets] = useState<OutletRow[] | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ outlet: OutletRow | null } | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/outlets${showArchived ? "?archived=1" : ""}`, { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (!active) return;
        if (!res.ok) {
          setLoadError(body?.error ?? LOAD_FAILED);
          return;
        }
        setOutlets(body.outlets as OutletRow[]);
        setCanManage(Boolean(body.canManage));
        setLoadError(null);
      } catch {
        if (active) setLoadError(LOAD_FAILED);
      }
    })();
    return () => {
      active = false;
    };
  }, [showArchived, attempt]);

  const onSaved = (saved: OutletRow, text: string) => {
    setOutlets((list) => {
      if (!list) return [saved];
      return list.some((x) => x.id === saved.id) ? list.map((x) => (x.id === saved.id ? saved : x)) : [...list, saved];
    });
    setDialog(null);
    setMessage({ tone: "success", text });
  };

  const toggleArchive = async (o: OutletRow) => {
    setBusyId(o.id);
    setMessage(null);
    try {
      const res = await fetch(`/api/outlets/${o.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: !o.archived }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setMessage({ tone: "warning", text: body?.error ?? "Could not update this location. Try again." });
        return;
      }
      const updated = body as OutletRow;
      setOutlets((list) => (list ? (showArchived ? list.map((x) => (x.id === updated.id ? updated : x)) : list.filter((x) => x.id !== updated.id)) : list));
      setMessage({
        tone: "success",
        text: updated.archived ? `Archived ${updated.branch}. Its records stay, but it takes no new bookings.` : `Restored ${updated.branch}.`,
      });
    } catch {
      setMessage({ tone: "warning", text: "No connection. Check your internet and try again." });
    } finally {
      setBusyId(null);
    }
  };

  const busy = busyId !== null;

  return (
    <section className="card-shadow rounded-lg border border-outline-variant bg-surface" aria-label="Locations">
      <header className="flex flex-col gap-gutter-sm border-b border-outline-variant px-gutter-lg py-gutter-md sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-title text-title-md text-on-surface">Locations</h2>
          <p className="font-body text-body-sm text-on-surface-variant">Branches, clinics and hospital sites. Patients and their records are shared across all locations.</p>
        </div>
        {canManage && (
          <button
            type="button"
            disabled={outlets === null || busy}
            onClick={() => {
              setMessage(null);
              setDialog({ outlet: null });
            }}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm bg-primary px-gutter-md py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50"
          >
            <Icon name="add_business" className="text-title-md" />
            Add location
          </button>
        )}
      </header>

      <div className="flex flex-col gap-gutter-md px-gutter-lg pt-gutter-md empty:hidden">
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        {!canManage && outlets && <Notice>Only the clinic owner or an administrator can add or change locations.</Notice>}
      </div>

      <div className="flex items-center justify-between gap-gutter-md px-gutter-lg pt-gutter-md">
        <p className="font-body text-body-sm text-on-surface-variant">{showArchived ? "Showing all locations, including archived" : "Showing active locations"}</p>
        <button
          type="button"
          aria-pressed={showArchived}
          disabled={busy}
          onClick={() => setShowArchived((v) => !v)}
          className="rounded-sm px-gutter-md py-1.5 font-label text-label-lg text-primary hover:bg-surface-container-low disabled:opacity-50"
        >
          {showArchived ? "Hide archived" : "Show archived"}
        </button>
      </div>

      <div className="pt-gutter-md">
        {loadError ? (
          <div className="flex flex-col items-start gap-gutter-sm px-gutter-lg pb-gutter-lg">
            <p role="alert" className="font-body text-body-md text-error">
              {loadError}
            </p>
            <button
              type="button"
              onClick={() => {
                setLoadError(null);
                setAttempt((n) => n + 1);
              }}
              className="rounded-sm border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low"
            >
              Try again
            </button>
          </div>
        ) : outlets === null ? (
          <div role="status" aria-busy="true" className="divide-y divide-outline-variant">
            <span className="sr-only">Loading locations</span>
            {[0, 1].map((i) => (
              <div key={i} aria-hidden="true" className="flex flex-col gap-3 px-gutter-lg py-gutter-md">
                <Skeleton className="h-4 w-56 max-w-full" />
                <Skeleton className="h-3 w-80 max-w-full" />
                <Skeleton className="h-3 w-64 max-w-full" />
              </div>
            ))}
          </div>
        ) : outlets.length === 0 ? (
          <p className="px-gutter-lg pb-gutter-lg font-body text-body-md text-on-surface-variant">
            {showArchived ? "No locations yet." : "No active locations."} {canManage ? "Add one to start taking bookings." : "Ask the clinic owner to add one."}
          </p>
        ) : (
          <ul className="divide-y divide-outline-variant">
            {outlets.map((o) => (
              <li key={o.id} className={`flex flex-col gap-gutter-sm px-gutter-lg py-gutter-md md:flex-row md:items-center ${o.archived ? "opacity-70" : ""}`}>
                <div className="flex min-w-0 flex-1 items-start gap-gutter-md">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-soft-mint text-on-soft-mint">
                    <Icon name="storefront" className="text-title-lg" />
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-gutter-sm font-label text-label-lg text-on-surface">
                      {o.name} · {o.branch}
                      {o.archived && <Badge tone="neutral">Archived</Badge>}
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant">{o.address || "No address yet"}</p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {[o.sessionLabel, o.hoursLabel || "Hours not set"].filter(Boolean).join(" · ")}
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant">{o.latitude !== null && o.longitude !== null ? "Pinned on the map" : "No map pin"}</p>
                  </div>
                </div>
                {canManage && (
                  <div className="flex flex-wrap gap-gutter-sm md:justify-end">
                    {!o.archived && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setMessage(null);
                          setDialog({ outlet: o });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-sm border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
                      >
                        <Icon name="edit" className="text-title-md" />
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => toggleArchive(o)}
                      className="rounded-sm px-gutter-md py-1.5 font-label text-label-lg text-on-surface-variant hover:bg-surface-container-low disabled:opacity-50"
                    >
                      {busyId === o.id ? "Saving…" : o.archived ? "Restore" : "Archive"}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="border-t border-outline-variant px-gutter-lg py-gutter-md font-body text-body-sm text-on-surface-variant">
        Locations with history are archived, not deleted, so past visits and bills stay intact. An archived location takes no new bookings.
      </p>

      {dialog && <OutletDialog outlet={dialog.outlet} onClose={() => setDialog(null)} onSaved={onSaved} />}
    </section>
  );
}
