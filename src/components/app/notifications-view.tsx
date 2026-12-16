"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "./ui";
import { Skeleton } from "./skeleton";
import { NOTIFICATIONS_CHANGED } from "./notification-bell";
import { useDateTimeFormatter } from "./workspace-context";

type Item = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  href: string | null;
  createdAt: string;
  read: boolean;
};

type Inbox = { unread: number; items: Item[] };

/** The alerts this person chose in Settings > Notifications, newest first. */
export default function NotificationsView() {
  const fmtDateTime = useDateTimeFormatter();
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications?limit=100", { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Could not load your notifications.");
      setInbox(body as Inbox);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your notifications.");
    }
  }, []);

  useEffect(() => {
    let alive = true;
    fetch("/api/notifications?limit=100", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!alive) return;
        if (!res.ok) throw new Error(body?.error ?? "Could not load your notifications.");
        setInbox(body as Inbox);
        setError(null);
      })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof Error ? err.message : "Could not load your notifications.");
      });
    return () => {
      alive = false;
    };
  }, []);

  const markRead = async (ids: string[] | null) => {
    setBusy(true);
    try {
      await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ids ? { ids } : {}),
        cache: "no-store",
      });
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-title text-title-lg text-on-surface">Notifications</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Only the alerts you chose appear here.{" "}
            <Link href="/settings/notifications" className="text-primary underline underline-offset-4">
              Change alerts
            </Link>
          </p>
        </div>
        {inbox && inbox.unread > 0 && (
          <button
            type="button"
            onClick={() => void markRead(null)}
            disabled={busy}
            className="inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full border border-outline-variant bg-surface px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-soft-mint disabled:opacity-60"
          >
            <Icon name="mark_chat_read" className="text-title-md" />
            Mark all as read
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-md border border-outline-variant bg-surface p-gutter-lg">
          <p className="font-body text-body-md text-on-surface-variant">{error}</p>
          <button type="button" onClick={() => void load()} className="rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
            Try again
          </button>
        </div>
      )}

      {!inbox && !error && (
        <div role="status" aria-busy="true" className="flex flex-col gap-gutter-sm">
          <span className="sr-only">Loading your notifications</span>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      )}

      {inbox && inbox.items.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-outline-variant bg-surface px-gutter-lg py-gutter-xl text-center">
          <Icon name="notifications" className="text-title-lg text-on-surface-variant" />
          <p className="font-title text-title-md text-on-surface">No notifications yet</p>
          <p className="max-w-md font-body text-body-md text-on-surface-variant">
            When something you chose to hear about happens, such as a new online booking, it appears here with a chime.
          </p>
        </div>
      )}

      {inbox && inbox.items.length > 0 && (
        <ul className="flex flex-col gap-gutter-sm">
          {inbox.items.map((item) => {
            const row = (
              <>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-surface-container-low text-on-surface-variant">
                  <Icon name={item.kind === "approval" ? "pending_actions" : "event_available"} className="text-title-md" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-label text-label-lg text-on-surface">{item.title}</span>
                  {item.body && <span className="block truncate font-body text-body-md text-on-surface-variant">{item.body}</span>}
                  <span className="block font-body text-body-sm text-on-surface-variant">
                    {fmtDateTime(new Date(item.createdAt))}
                  </span>
                </span>
                {!item.read && <span aria-label="Unread" className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />}
              </>
            );
            const className = `flex items-center gap-gutter-md rounded-md border border-outline-variant bg-surface p-gutter-md ${
              item.read ? "" : "border-primary/40 bg-soft-mint/40"
            } hover:bg-surface-container-low`;
            return (
              <li key={item.id}>
                {item.href ? (
                  <Link
                    href={item.href}
                    onClick={() => {
                      if (!item.read) void markRead([item.id]);
                    }}
                    className={className}
                  >
                    {row}
                  </Link>
                ) : (
                  <div className={className}>{row}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
