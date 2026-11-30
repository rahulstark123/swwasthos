"use client";

import { useState } from "react";
import { Icon } from "./ui";

export type Paged<T> = {
  pageItems: T[];
  page: number;
  pages: number;
  size: number;
  total: number;
  start: number;
  sizes: number[];
  setPage: (p: number) => void;
  setSize: (s: number) => void;
};

/** Client-side paging. The page is clamped, so shrinking a list by filtering never leaves an empty page. */
export function usePagination<T>(items: T[], initialSize = 10, sizes: number[] = [5, 10, 25, 50]): Paged<T> {
  const [page, setPage] = useState(1);
  const [size, setSizeState] = useState(initialSize);
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(page, pages);
  const start = (current - 1) * size;
  return {
    pageItems: items.slice(start, start + size),
    page: current,
    pages,
    size,
    total: items.length,
    start,
    sizes: sizes.includes(initialSize) ? sizes : [...sizes, initialSize].sort((a, b) => a - b),
    setPage: (p) => setPage(Math.min(Math.max(1, p), pages)),
    setSize: (s) => {
      setSizeState(s);
      setPage(1);
    },
  };
}

/** Page numbers with gaps, e.g. 1 … 4 5 6 … 12 */
function pageList(page: number, pages: number): (number | "gap")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const set = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push("gap");
    out.push(n);
  });
  return out;
}

const iconBtn =
  "inline-flex h-9 w-9 items-center justify-center rounded-sm text-on-surface-variant transition-colors duration-state-change hover:bg-surface-container-low hover:text-on-surface disabled:pointer-events-none disabled:opacity-40";

export function Pagination<T>({ p, noun = "rows", className = "" }: { p: Paged<T>; noun?: string; className?: string }) {
  if (p.total === 0) return null;
  const from = p.start + 1;
  const to = Math.min(p.start + p.size, p.total);

  return (
    <nav
      aria-label={`Pagination for ${noun}`}
      className={`flex flex-col gap-gutter-sm border-t border-outline-variant px-gutter-lg py-gutter-sm sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <div className="flex items-center gap-gutter-md">
        <label className="flex items-center gap-2 font-body text-body-sm text-on-surface-variant">
          <span className="whitespace-nowrap">Rows per page</span>
          <select
            value={p.size}
            onChange={(e) => p.setSize(Number(e.target.value))}
            className="rounded-sm border border-outline-variant bg-surface py-1 pl-2 font-label text-label-md text-on-surface focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20"
          >
            {p.sizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <p className="whitespace-nowrap font-body text-body-sm tabular-nums text-on-surface-variant" aria-live="polite">
          {from}–{to} of {p.total} {noun}
        </p>
      </div>

      <div className="flex items-center gap-0.5 self-end sm:self-auto">
        <button type="button" className={iconBtn} onClick={() => p.setPage(1)} disabled={p.page === 1} aria-label="First page">
          <Icon name="first_page" className="text-title-lg" />
        </button>
        <button type="button" className={iconBtn} onClick={() => p.setPage(p.page - 1)} disabled={p.page === 1} aria-label="Previous page">
          <Icon name="chevron_left" className="text-title-lg" />
        </button>
        <span className="hidden items-center gap-0.5 sm:flex">
          {pageList(p.page, p.pages).map((n, i) =>
            n === "gap" ? (
              <span key={`gap-${i}`} className="px-1 text-on-surface-variant" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={n}
                type="button"
                onClick={() => p.setPage(n)}
                aria-label={`Page ${n}`}
                aria-current={n === p.page ? "page" : undefined}
                className={`h-9 min-w-9 rounded-sm px-2 font-label text-label-lg tabular-nums transition-colors duration-state-change ${
                  n === p.page ? "bg-primary text-on-primary" : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                }`}
              >
                {n}
              </button>
            ),
          )}
        </span>
        <span className="px-2 font-label text-label-md tabular-nums text-on-surface-variant sm:hidden">
          Page {p.page} of {p.pages}
        </span>
        <button type="button" className={iconBtn} onClick={() => p.setPage(p.page + 1)} disabled={p.page === p.pages} aria-label="Next page">
          <Icon name="chevron_right" className="text-title-lg" />
        </button>
        <button type="button" className={iconBtn} onClick={() => p.setPage(p.pages)} disabled={p.page === p.pages} aria-label="Last page">
          <Icon name="last_page" className="text-title-lg" />
        </button>
      </div>
    </nav>
  );
}
