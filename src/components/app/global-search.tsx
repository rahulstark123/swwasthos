"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Icon } from "./ui";
import { invoices, patients, patientName, staff, formatINR, invoiceTotal, roleLabels } from "@/lib/mock-data";

type Result = { id: string; group: "Patients" | "Invoices" | "Staff" | "Pages"; title: string; detail: string; href: string; icon: string };

// Pages the search can jump to. Patients, invoices and staff come from the data files below.
const pages: { label: string; href: string; icon: string }[] = [
  { label: "Dashboard", href: "/dashboard", icon: "dashboard" },
  { label: "Queue", href: "/queue", icon: "confirmation_number" },
  { label: "Appointments", href: "/appointments", icon: "calendar_month" },
  { label: "Patients", href: "/patients", icon: "group" },
  { label: "Billing", href: "/billing", icon: "receipt_long" },
  { label: "Reports", href: "/reports", icon: "bar_chart" },
  { label: "Staff", href: "/staff", icon: "badge" },
  { label: "Settings", href: "/settings/profile", icon: "settings" },
  { label: "Plan and billing", href: "/settings/plan", icon: "credit_card" },
  { label: "Outlets", href: "/settings/outlets", icon: "storefront" },
];

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/** Everything searchable. Built once; with the backend this becomes a server-side search per clinic. */
const index: Result[] = [
  ...patients.map((p) => ({
    id: `patient-${p.id}`,
    group: "Patients" as const,
    title: p.name,
    detail: [p.mrn, p.email, ...p.problems.filter((x) => x.status !== "resolved").map((x) => x.name)].join(" · "),
    href: `/patients/${p.id}`,
    icon: "person",
  })),
  ...invoices.map((inv) => ({
    id: `invoice-${inv.id}`,
    group: "Invoices" as const,
    title: inv.id,
    detail: `${patientName(inv.patientId)} · ${formatINR(invoiceTotal(inv))} · ${inv.date}`,
    href: "/billing",
    icon: "receipt_long",
  })),
  ...staff.map((s) => ({
    id: `staff-${s.id}`,
    group: "Staff" as const,
    title: s.name,
    detail: `${roleLabels[s.role]} · ${s.dept}`,
    href: "/staff",
    icon: "badge",
  })),
  ...pages.map((p) => ({
    id: `page-${p.href}`,
    group: "Pages" as const,
    title: p.label,
    detail: "Go to page",
    href: p.href,
    icon: p.icon,
  })),
];

function search(query: string): Result[] {
  const q = norm(query);
  if (!q) return [];
  const scored = index
    .map((r) => {
      const title = norm(r.title);
      const detail = norm(r.detail);
      if (title.startsWith(q)) return { r, score: 0 };
      if (title.includes(q)) return { r, score: 1 };
      if (detail.includes(q)) return { r, score: 2 };
      return null;
    })
    .filter((x): x is { r: Result; score: number } => x !== null)
    .sort((a, b) => a.score - b.score);
  // Keep the top results from each group so no single group crowds out the others.
  const perGroup: Record<Result["group"], number> = { Patients: 0, Invoices: 0, Staff: 0, Pages: 0 };
  return scored
    .filter(({ r }) => {
      perGroup[r.group] += 1;
      return perGroup[r.group] <= 4;
    })
    .map((x) => x.r);
}

function ResultList({ results, activeIndex, onPick, query }: { results: Result[]; activeIndex: number; onPick: (r: Result) => void; query: string }) {
  if (!query.trim()) {
    return (
      <div className="px-gutter-lg py-gutter-xl text-center font-body text-body-md text-on-surface-variant">
        Start typing to find a patient, invoice, staff member or page.
      </div>
    );
  }
  if (results.length === 0) {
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
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const results = useMemo(() => search(query), [query]);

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
        className="inline-flex h-10 shrink-0 items-center gap-2 rounded-sm border border-outline-variant bg-surface px-gutter-sm font-label text-label-lg text-on-surface-variant hover:border-outline hover:bg-surface-container-low sm:w-56 sm:px-gutter-md xl:w-64"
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
            <ResultList results={results} activeIndex={active} onPick={pick} query={query} />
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