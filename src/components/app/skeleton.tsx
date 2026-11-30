import type { CSSProperties } from "react";

/**
 * Skeleton placeholders. Shown where data is still loading, in the shape of the content that will
 * replace it, so the page does not jump when the data arrives. Screen readers hear one "Loading"
 * message per block, not every bar.
 */

const BLOCK = "animate-pulse rounded-sm bg-surface-container-high";

/** One grey bar or shape. Give it a size with classes, e.g. "h-4 w-40". */
export function Skeleton({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden="true" className={`${BLOCK} ${className}`} style={style} />;
}

/** Table-shaped placeholder: a header row and a number of body rows. */
export function SkeletonTable({ rows = 5, columns = 4 }: { rows?: number; columns?: number }) {
  const grid = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } satisfies CSSProperties;
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-md border border-outline-variant bg-surface">
      <div className="grid gap-gutter-md border-b border-outline-variant bg-background px-gutter-lg py-gutter-md" style={grid}>
        {Array.from({ length: columns }, (_, c) => (
          <Skeleton key={c} className="h-3 w-3/4" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="grid items-center gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md last:border-b-0" style={grid}>
          {Array.from({ length: columns }, (_, c) => (
            <Skeleton key={c} className={`h-4 ${c === 0 ? "w-5/6" : c === columns - 1 ? "w-1/2" : "w-2/3"}`} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Stat-card row, e.g. the four numbers at the top of the dashboard. */
export function SkeletonStats({ count = 4 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="grid grid-cols-2 gap-gutter-md lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-md border border-outline-variant bg-surface p-gutter-md">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-3 w-28" />
        </div>
      ))}
    </div>
  );
}

/** A whole page while its data loads: heading, stats and a table. Used for route and clinic loading. */
export function PageSkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-gutter-xl">
      <span className="sr-only">Loading</span>
      <div aria-hidden="true" className="flex flex-col gap-3">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-72 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <SkeletonStats />
      <SkeletonTable rows={6} columns={4} />
    </div>
  );
}

/** The menu items while the clinic loads. */
export function SkeletonNav({ count = 8 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-1 px-gutter-sm">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-gutter-md px-gutter-md py-2.5">
          <Skeleton className="h-5 w-5 rounded-full" />
          <Skeleton className="h-4 w-28" />
        </div>
      ))}
    </div>
  );
}
