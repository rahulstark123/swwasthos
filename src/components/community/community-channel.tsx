"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/app/ui";
import { useToast } from "@/components/toast";
import { OFFLINE_MESSAGE } from "@/lib/use-api";
import { COMMUNITY_BODY_MAX, COMMUNITY_TITLE_MAX } from "@/lib/community-limits";

export type ChannelPost = {
  id: string;
  title: string | null;
  body: string;
  authorName: string;
  createdAt: string;
  mine: boolean;
  canDelete: boolean;
};

/** Messages from the same person within this gap are grouped under one header, as in a chat window. */
const GROUP_WINDOW_MS = 5 * 60 * 1000;

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

function dayLabel(d: Date, now: Date) {
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dayKey(d) === dayKey(now)) return "Today";
  if (dayKey(d) === dayKey(yesterday)) return "Yesterday";
  return d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "?";

type Row = { kind: "day"; key: string; label: string } | { kind: "message"; post: ChannelPost; grouped: boolean; time: string };

/**
 * A Slack-style channel: a header, the messages oldest first with day dividers, and a message box at the bottom.
 * Patients see the same channel but cannot write in it. Posts come from the server newest first.
 */
export default function CommunityChannel({
  title,
  subtitle,
  posts,
  canPost,
  memberCount,
  footnote,
}: {
  title: string;
  subtitle: string;
  posts: ChannelPost[];
  canPost: boolean;
  memberCount?: number;
  footnote?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const listRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState("");
  const [draftTitle, setDraftTitle] = useState("");
  const [showTitle, setShowTitle] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const rows = useMemo<Row[]>(() => {
    const now = new Date();
    const oldestFirst = [...posts].reverse();
    const out: Row[] = [];
    let prev: ChannelPost | null = null;
    let prevDay = "";
    for (const post of oldestFirst) {
      const at = new Date(post.createdAt);
      const key = dayKey(at);
      if (key !== prevDay) out.push({ kind: "day", key, label: dayLabel(at, now) });
      const grouped =
        prev !== null && key === prevDay && prev.authorName === post.authorName && at.getTime() - new Date(prev.createdAt).getTime() < GROUP_WINDOW_MS;
      out.push({ kind: "message", post, grouped, time: at.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) });
      prev = post;
      prevDay = key;
    }
    return out;
  }, [posts]);

  // Keep the newest message in view, as a chat window does.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [rows.length]);

  const send = async () => {
    if (sending) return;
    const text = draft.trim();
    if (!text) {
      setError("Write the update first.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: showTitle ? draftTitle : "", body: draft }),
        cache: "no-store",
      });
      const result = await res.json().catch(() => null);
      if (!res.ok) {
        setError(result?.fieldErrors?.body ?? result?.fieldErrors?.title ?? result?.error ?? "Could not post. Try again.");
        return;
      }
      setDraft("");
      setDraftTitle("");
      setShowTitle(false);
      router.refresh();
    } catch {
      toast.error(OFFLINE_MESSAGE);
    } finally {
      setSending(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send();
  };

  // Enter sends; Shift+Enter starts a new line.
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  const remove = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/community/${id}`, { method: "DELETE", cache: "no-store" });
      const result = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(result?.error ?? "Could not delete the message. Try again.");
        return;
      }
      setConfirmingId(null);
      router.refresh();
    } catch {
      toast.error(OFFLINE_MESSAGE);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section aria-label={`${title} channel`} className="card-shadow flex h-[min(72vh,760px)] min-h-[460px] flex-col overflow-hidden rounded-lg border border-outline-variant bg-surface">
      <header className="flex items-center justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
        <div className="min-w-0">
          <p className="flex items-center gap-1 font-title text-title-md text-on-surface">
            <span className="text-on-surface-variant">#</span>
            {title}
          </p>
          <p className="truncate font-body text-body-sm text-on-surface-variant">{subtitle}</p>
        </div>
        {memberCount !== undefined && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-surface-container-low px-gutter-sm py-1 font-label text-label-md text-on-surface-variant" title="Patients in the community">
            <Icon name="group" className="text-title-md" />
            {memberCount}
          </span>
        )}
      </header>

      <div ref={listRef} role="log" aria-live="polite" aria-label="Messages" className="flex-1 overflow-y-auto px-gutter-md py-gutter-md">
        {rows.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-gutter-sm p-gutter-xl text-center">
            <Icon name="forum" className="text-display-md text-on-surface-variant" />
            <p className="font-title text-title-md text-on-surface">No messages yet</p>
            <p className="font-body text-body-md text-on-surface-variant">{canPost ? "Post the first update below." : "Updates from the clinic appear here."}</p>
          </div>
        ) : (
          rows.map((row) => {
            if (row.kind === "day") {
              return (
                <div key={`day-${row.key}`} className="my-gutter-md flex items-center gap-gutter-sm" role="separator">
                  <span className="h-px flex-1 bg-outline-variant" />
                  <span className="font-label text-label-md text-on-surface-variant" suppressHydrationWarning>
                    {row.label}
                  </span>
                  <span className="h-px flex-1 bg-outline-variant" />
                </div>
              );
            }
            const { post: p, grouped, time } = row;
            return (
              <div key={p.id} className={`group relative flex gap-gutter-md rounded-sm px-gutter-sm hover:bg-surface-container-low ${grouped ? "py-0.5" : "mt-gutter-sm py-1"}`}>
                {grouped ? (
                  <span className="w-9 shrink-0 pt-1 text-right font-body text-label-md text-on-surface-variant opacity-0 group-hover:opacity-100" suppressHydrationWarning>
                    {time}
                  </span>
                ) : (
                  <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md font-label text-label-lg ${p.mine ? "bg-primary text-on-primary" : "bg-soft-mint text-primary"}`}>
                    {initials(p.authorName)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  {!grouped && (
                    <div className="flex flex-wrap items-baseline gap-gutter-sm">
                      <span className="font-label text-label-lg font-semibold text-on-surface">{p.authorName}</span>
                      <time className="font-body text-body-sm text-on-surface-variant" suppressHydrationWarning>
                        {time}
                      </time>
                      {p.mine && <span className="rounded-sm bg-soft-mint px-1.5 font-label text-label-md text-primary">You</span>}
                    </div>
                  )}
                  {p.title && <p className="font-title text-title-md text-on-surface">{p.title}</p>}
                  <p className="whitespace-pre-line break-words font-body text-body-md text-on-surface">{p.body}</p>
                </div>

                {p.canDelete && (
                  <div className="absolute right-gutter-sm top-1">
                    {confirmingId === p.id ? (
                      <div className="flex items-center gap-1.5 rounded-sm border border-outline-variant bg-surface px-1.5 py-1 shadow-sm">
                        <span className="font-body text-body-sm text-on-surface-variant">Delete?</span>
                        <button type="button" onClick={() => setConfirmingId(null)} className="rounded-sm px-2 py-0.5 font-label text-label-md text-on-surface hover:bg-surface-container-low">
                          Keep
                        </button>
                        <button type="button" onClick={() => remove(p.id)} disabled={deletingId === p.id} className="rounded-full bg-error px-2 py-0.5 font-label text-label-md text-on-error disabled:opacity-60">
                          {deletingId === p.id ? "…" : "Delete"}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label="Delete message"
                        onClick={() => setConfirmingId(p.id)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-on-surface-variant opacity-0 hover:bg-surface-container hover:text-error focus-visible:opacity-100 group-hover:opacity-100"
                      >
                        <Icon name="delete" className="text-title-md" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {canPost ? (
        <form onSubmit={onSubmit} noValidate className="border-t border-outline-variant p-gutter-md">
          {showTitle && (
            <input
              value={draftTitle}
              maxLength={COMMUNITY_TITLE_MAX}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="Title"
              aria-label="Title"
              className="mb-2 w-full rounded-sm border border-outline bg-surface px-gutter-md py-1.5 font-title text-title-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20"
            />
          )}
          <div className="flex items-end gap-gutter-sm rounded-md border border-outline bg-surface px-gutter-md py-2 focus-within:border-emerald focus-within:ring-[3px] focus-within:ring-emerald/20">
            <button
              type="button"
              onClick={() => setShowTitle((s) => !s)}
              aria-label={showTitle ? "Remove title" : "Add a title"}
              aria-pressed={showTitle}
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm ${showTitle ? "bg-soft-mint text-primary" : "text-on-surface-variant hover:bg-surface-container-low"}`}
            >
              <Icon name="title" className="text-title-md" />
            </button>
            <textarea
              rows={1}
              value={draft}
              maxLength={COMMUNITY_BODY_MAX}
              onChange={(e) => {
                setDraft(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={onKeyDown}
              placeholder={`Message #${title}`}
              aria-label="Message"
              className="max-h-40 min-h-[32px] flex-1 resize-none bg-transparent py-1 font-body text-body-md text-on-surface placeholder:text-outline focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || draft.trim() === ""}
              aria-label="Send message"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-40"
            >
              <Icon name="send" className="text-title-md" />
            </button>
          </div>
          <div className="mt-1 flex items-center justify-between gap-gutter-sm font-body text-body-sm text-on-surface-variant">
            <span>{error ? <span className="text-error">{error}</span> : "Enter to send, Shift+Enter for a new line"}</span>
            <span>
              {draft.length}/{COMMUNITY_BODY_MAX}
            </span>
          </div>
        </form>
      ) : (
        <footer className="border-t border-outline-variant bg-surface-container-low px-gutter-lg py-gutter-sm font-body text-body-sm text-on-surface-variant">
          {footnote ?? "Only the clinic can post here."}
        </footer>
      )}
    </section>
  );
}
