"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./ui";
import { Skeleton } from "./skeleton";
import { playNotificationChime } from "@/lib/notification-sound";
import { useDateTimeFormatter } from "./workspace-context";

/** The unread count the browser last saw. A higher count on the next look means a new alert, so the chime plays. */
const SEEN_KEY = "swwasth:alerts-unread-seen";

/** Sent after alerts are marked read, so the bell count updates straight away. */
export const NOTIFICATIONS_CHANGED = "swwasth:notifications-changed";

/** How many alerts the dropdown lists before the "Show all" link. */
const PREVIEW_COUNT = 10;

type PreviewItem = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  href: string | null;
  createdAt: string;
  read: boolean;
};

type Preview = { unread: number; items: PreviewItem[] };

/**
 * Bell in the top bar. Clicking it opens a short list of the latest alerts with a "Show all" link to the
 * notifications page. The count is looked up when the person moves to another page, and the list is fetched
 * each time the menu opens. Nothing is pushed live.
 */
export default function NotificationBell() {
  const pathname = usePathname();
  const fmtDateTime = useDateTimeFormatter();
  const [unread, setUnread] = useState(0);
  // The menu stays open only on the page it was opened on, so it closes when the person navigates.
  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = openFor === pathname;
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Count for the bell badge, and the chime when it has gone up.
  useEffect(() => {
    let alive = true;
    const load = () => {
      fetch("/api/notifications?limit=1", { cache: "no-store" })
        .then(async (res) => {
          if (!res.ok || !alive) return;
          const body = (await res.json()) as { unread: number };
          if (!alive) return;
          setUnread(body.unread);

          let seen = 0;
          try {
            seen = Number(window.localStorage.getItem(SEEN_KEY) ?? 0) || 0;
          } catch {
            // Storage can be blocked; the chime then plays whenever there is any unread alert.
          }
          if (body.unread > seen) playNotificationChime();
          try {
            window.localStorage.setItem(SEEN_KEY, String(body.unread));
          } catch {
            // Ignored, as above.
          }
        })
        .catch(() => {
          // Offline: keep the last count.
        });
    };

    load();
    window.addEventListener(NOTIFICATIONS_CHANGED, load);
    return () => {
      alive = false;
      window.removeEventListener(NOTIFICATIONS_CHANGED, load);
    };
  }, [pathname]);

  // The latest alerts, fetched each time the menu opens.
  useEffect(() => {
    if (!open) return;
    let alive = true;
    fetch(`/api/notifications?limit=${PREVIEW_COUNT}`, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!alive) return;
        if (!res.ok) throw new Error(body?.error ?? "Could not load your notifications.");
        const data = body as Preview;
        setPreview(data);
        setUnread(data.unread);
        setPreviewError(null);
      })
      .catch((err: unknown) => {
        if (alive) setPreviewError(err instanceof Error ? err.message : "Could not load your notifications.");
      });
    return () => {
      alive = false;
    };
  }, [open]);

  // Clicking outside the menu or pressing Escape closes it.
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpenFor(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenFor(null);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Opening an alert marks it read. The link does the navigation.
  const openItem = (item: PreviewItem) => {
    setOpenFor(null);
    if (item.read) return;
    fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [item.id] }),
      cache: "no-store",
    })
      .then(() => window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED)))
      .catch(() => {});
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpenFor(open ? null : pathname)}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Notifications"
        className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-outline-variant bg-surface text-on-surface-variant hover:border-outline hover:bg-surface-container-low hover:text-on-surface"
      >
        <Icon name="notifications" className="text-title-md" />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1.5 -top-1.5 min-w-[1.25rem] rounded-full bg-error px-1 text-center font-label text-label-sm leading-5 text-surface"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="saas-shadow fixed inset-x-4 top-20 z-50 flex max-h-[70vh] flex-col overflow-hidden rounded-md border border-outline-variant bg-surface sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-outline-variant px-gutter-md py-gutter-sm">
            <p className="font-title text-title-md text-on-surface">Notifications</p>
            {unread > 0 && <span className="font-body text-body-sm text-on-surface-variant">{unread} unread</span>}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {!preview && !previewError && (
              <div role="status" aria-busy="true" className="flex flex-col gap-2 p-gutter-md">
                <span className="sr-only">Loading notifications</span>
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            )}
            {previewError && (
              <p role="alert" className="p-gutter-md font-body text-body-md text-error">
                {previewError}
              </p>
            )}
            {preview && preview.items.length === 0 && (
              <p className="px-gutter-md py-gutter-lg text-center font-body text-body-md text-on-surface-variant">No notifications yet.</p>
            )}
            {preview && preview.items.length > 0 && (
              <ul className="divide-y divide-outline-variant">
                {preview.items.map((item) => {
                  const rowClass = `flex w-full items-start gap-gutter-md px-gutter-md py-gutter-sm text-left hover:bg-surface-container-low ${
                    item.read ? "" : "bg-soft-mint/40"
                  }`;
                  const content = (
                    <>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-label text-label-lg text-on-surface">{item.title}</span>
                        {item.body && <span className="block truncate font-body text-body-sm text-on-surface-variant">{item.body}</span>}
                        <span className="block font-body text-body-sm text-on-surface-variant">
                          {fmtDateTime(new Date(item.createdAt))}
                        </span>
                      </span>
                      {!item.read && <span aria-label="Unread" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                    </>
                  );
                  return (
                    <li key={item.id}>
                      {item.href ? (
                        <Link href={item.href} onClick={() => openItem(item)} className={rowClass}>
                          {content}
                        </Link>
                      ) : (
                        <div className={rowClass}>{content}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <Link
            href="/notifications"
            onClick={() => setOpenFor(null)}
            className="border-t border-outline-variant px-gutter-md py-gutter-sm text-center font-label text-label-lg text-primary hover:bg-surface-container-low"
          >
            Show all
          </Link>
        </div>
      )}
    </div>
  );
}
