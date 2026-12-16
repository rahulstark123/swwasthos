"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Icon } from "./ui";
import { useApi } from "@/lib/use-api";

type Result = { id: string; group: "Patients" | "Invoices" | "Staff" | "Pages"; title: string; detail: string; href: string; icon: string };

/** Pause after the last keystroke before searching, so each word does not send a request. */
const DEBOUNCE_MS = 200;

function ResultList({
  results,
  activeIndex,
  onPick,
  query,
  searching,
  error,
}: {
  results: Result[];
  activeIndex: number;
  onPick: (r: Result) => void;
  query: string;
  searching: boolean;
  error: string | null;
}) {
  if (!query.trim()) {
    return (
      <div className="px-gutter-lg py-gutter-xl text-center font-body text-body-md text-on-surface-variant">
        Start typing to find a patient, invoice, staff member or page.
      </div>
    );
  }
  if (results.length === 0) {
    if (error) return <div className="px-gutter-lg py-gutter-xl text-center font-body text-body-md text-error">{error}</div>;
    if (searching) return <div className="px-gutter-lg py-gutter-xl text-center font-body text-body-md text-on-surface-variant">Searching…</div>;
    return <div className="px-gutter-lg py-gutter-xl text-center font-body text-body-md text-on-surface-variant">No results for &ldquo;{query}&rdquo;.</div>;
  }
  const groups = ["Patients", "Invoices", "Staff", "Pages"] as const;
  let flat = -1;
  return (
    <div role="listbox" aria-label="Search results" className="max-h-[52vh] overflow-y-auto pb-gutter-sm">
      {groups.map((g) => {
        const items = results.filter((r) => r.group === g);
        if (!items.length) return null;
        return (
          <div key={g}>
            <p className="px-gutter-lg pb-1 pt-gutter-md font-label text-label-sm uppercase tracking-wider text-on-surface-variant">{g}</p>
            {items.map((r) => {
              flat += 1;
              const isActive = flat === activeIndex;
              return (
                <button
                  key={r.id}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onClick={() => onPick(r)}
                  className={`flex w-full items-center gap-gutter-md px-gutter-lg py-2 text-left ${isActive ? "bg-soft-mint" : "hover:bg-surface-container-low"}`}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-surface-container-low text-on-surface-variant">
                    <Icon name={r.icon} className="text-title-md" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-label text-label-lg text-on-surface">{r.title}</span>
                    <span className="block truncate font-body text-body-sm text-on-surface-variant">{r.detail}</span>
                  </span>
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export default function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // The text actually searched: the query after a short pause.
  const [term, setTerm] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(query.trim()), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query]);

  const api = useApi<{ results: Result[] }>(term ? `/api/search?q=${encodeURIComponent(term)}` : null, 60_000);
  const results = term ? (api.data?.results ?? []) : [];
  const searching = !!query.trim() && (term !== query.trim() || api.loading);

  const close = () => {
    setOpen(false);
    setQuery("");
    setActive(0);
  };

  // "/" or Ctrl+K / Cmd+K opens the dialog from anywhere, unless the user is already typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = el?.tagName === "INPUT" || el?.tagName === "TEXTAREA" || el?.tagName === "SELECT" || !!el?.isContentEditable;
      if ((e.key === "/" && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) {
      const id = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [open]);

  const pick = (r: Result) => {
    close();
    router.push(r.href);
  };

  const onInputKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      pick(results[active]);
    }
  };

  return (
    <>
      {/* Trigger: looks like a search box, opens the dialog on click */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search the clinic"
        className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-outline-variant bg-surface px-gutter-sm font-label text-label-lg text-on-surface-variant hover:border-outline hover:bg-surface-container-low sm:w-44 sm:px-gutter-md xl:w-48 2xl:w-64"
      >
        <Icon name="search" className="text-title-md" />
        <span className="hidden flex-1 truncate text-left sm:inline">Search</span>
        <kbd className="hidden rounded border border-outline-variant px-1.5 font-mono text-mono-md sm:inline">/</kbd>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-on-surface/50 px-gutter-md pt-[12vh]" onMouseDown={(e) => e.target === e.currentTarget && close()}>
          <div role="dialog" aria-modal="true" aria-label="Search the clinic" className="saas-shadow w-full max-w-xl overflow-hidden rounded-xl border border-outline-variant bg-surface">
            <div className="flex items-center gap-gutter-sm border-b border-outline-variant px-gutter-lg py-gutter-md">
              <Icon name="search" className="shrink-0 text-title-lg text-on-surface-variant" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onInputKey}
                placeholder="Search patients, invoices, staff or pages"
                aria-label="Search"
                aria-autocomplete="list"
                className="w-full border-0 bg-transparent p-0 font-body text-body-lg text-on-surface placeholder:text-outline focus:outline-none focus:ring-0"
              />
              <button type="button" onClick={close} className="shrink-0 rounded-sm border border-outline-variant px-2 py-1 font-label text-label-md text-on-surface-variant hover:bg-surface-container-low">
                Esc
              </button>
            </div>
            <ResultList results={results} activeIndex={active} onPick={pick} query={query} searching={searching} error={term ? api.error : null} />
            <div className="flex items-center justify-between gap-gutter-md border-t border-outline-variant bg-background px-gutter-lg py-2 font-body text-body-sm text-on-surface-variant">
              <span>
                <kbd className="rounded border border-outline-variant px-1 font-mono text-mono-md">↑</kbd>{" "}
                <kbd className="rounded border border-outline-variant px-1 font-mono text-mono-md">↓</kbd> to move,{" "}
                <kbd className="rounded border border-outline-variant px-1 font-mono text-mono-md">Enter</kbd> to open
              </span>
              <span className="hidden sm:inline">
                <kbd className="rounded border border-outline-variant px-1 font-mono text-mono-md">Ctrl</kbd>+<kbd className="rounded border border-outline-variant px-1 font-mono text-mono-md">K</kbd> to open anywhere
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
