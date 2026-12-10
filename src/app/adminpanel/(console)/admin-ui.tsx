import type { ReactNode } from "react";
import { formatCount, formatPrice } from "@/lib/plans";

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <header className="mb-gutter-lg flex flex-wrap items-end justify-between gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-md text-on-surface">{title}</h1>
        {description ? <p className="mt-1 font-body text-body-md text-on-surface-variant">{description}</p> : null}
      </div>
      {action}
    </header>
  );
}

export function Panel({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card-shadow overflow-hidden rounded-lg border border-outline-variant bg-surface ${className}`}>
      {title ? (
        <header className="flex items-center justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
          <h2 className="font-title text-title-md text-on-surface">{title}</h2>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function Kpi({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "default" | "warn" }) {
  return (
    <div className="card-shadow rounded-lg border border-outline-variant bg-surface p-gutter-md">
      <p className="font-label text-label-md text-on-surface-variant">{label}</p>
      <p className={`mt-1 font-headline text-headline-sm tabular-nums ${tone === "warn" ? "text-warning" : "text-on-surface"}`}>{value}</p>
      {hint ? <p className="mt-1 font-body text-body-sm text-on-surface-variant">{hint}</p> : null}
    </div>
  );
}

/** Horizontal bars for a set of counts. Widths are relative to the largest value. */
export function BarList({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-gutter-md p-gutter-lg">
      {rows.map((r) => (
        <li key={r.label} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between font-label text-label-md text-on-surface">
            <span>{r.label}</span>
            <span className="tabular-nums">{formatCount(r.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-container-high">
            <div className="h-full rounded-full bg-emerald" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

const TONES: Record<string, string> = {
  ACTIVE: "bg-success-container text-on-success-container",
  TRIALING: "bg-soft-mint text-on-soft-mint",
  PAST_DUE: "bg-warning-container text-on-warning-container",
  CANCELLED: "bg-error-container text-on-error-container",
  OPEN: "bg-warning-container text-on-warning-container",
  IN_PROGRESS: "bg-soft-mint text-on-soft-mint",
  WAITING_FOR_YOU: "bg-surface-container-high text-on-surface",
  RESOLVED: "bg-success-container text-on-success-container",
  URGENT: "bg-error-container text-on-error-container",
  NORMAL: "bg-surface-container-high text-on-surface-variant",
  LOW: "bg-surface-container-high text-on-surface-variant",
};

export function StatusBadge({ value }: { value: string }) {
  const label = value.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-label-md ${TONES[value] ?? "bg-surface-container-high text-on-surface"}`}>
      {label}
    </span>
  );
}

export const PLAN_LABEL: Record<string, string> = { BASIC: "Basic", GROWTH: "Growth", MAX_PRO: "Max Pro", CUSTOM: "Custom" };

export function money(rupees: number) {
  return formatPrice(Math.round(rupees));
}

export function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

export function fmtDateTime(d: Date | string | null | undefined) {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
}

export const inputClass =
  "h-10 rounded-md border border-outline-variant bg-surface px-3 font-body text-body-md text-on-surface outline-none focus:border-emerald focus:ring-2 focus:ring-emerald/20";

export const buttonClass =
  "inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 font-label text-label-lg text-on-primary transition hover:bg-primary/90";

export const thClass = "px-gutter-md py-3 text-left font-label text-label-md uppercase tracking-wider text-on-surface-variant";
export const tdClass = "px-gutter-md py-3 align-middle font-body text-body-md text-on-surface";
