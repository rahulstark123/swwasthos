import type { ReactNode } from "react";

/** Material Symbols icon. `filled` switches to the solid variant, used for the active navigation item. */
export function Icon({ name, className = "", filled = false }: { name: string; className?: string; filled?: boolean }) {
  return (
    <span
      className={`material-symbols-outlined ${className}`}
      aria-hidden="true"
      style={filled ? { fontVariationSettings: '"FILL" 1, "wght" 500, "GRAD" 0, "opsz" 24' } : undefined}
    >
      {name}
    </span>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`card-shadow rounded-lg border border-outline-variant bg-surface ${className}`}>{children}</section>
  );
}

export function CardHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
      <h2 className="font-title text-title-md text-on-surface">{title}</h2>
      {action}
    </header>
  );
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: ReactNode; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-gutter-md md:flex-row md:items-end md:justify-between">
      <div className="flex flex-col gap-gutter-xs">
        {eyebrow && <p className="font-label text-label-sm uppercase tracking-wider text-success">{eyebrow}</p>}
        <h1 className="font-headline text-headline-md text-on-surface">{title}</h1>
        {description && <p className="font-body text-body-md text-on-surface-variant">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-gutter-sm">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint, icon, tone = "default" }: { label: string; value: string; hint?: string; icon: string; tone?: "default" | "warning" | "success" }) {
  const toneClass = tone === "warning" ? "text-warning" : tone === "success" ? "text-success" : "text-on-surface";
  return (
    <div className="card-shadow flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface p-gutter-lg">
      <div className="flex items-center justify-between">
        <p className="font-label text-label-md text-on-surface-variant">{label}</p>
        <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-soft-mint text-on-soft-mint">
          <Icon name={icon} className="text-title-md" />
        </span>
      </div>
      <p className={`font-headline text-headline-md tabular-nums ${toneClass}`}>{value}</p>
      {hint && <p className="font-body text-body-sm text-on-surface-variant">{hint}</p>}
    </div>
  );
}

const badgeTones = {
  neutral: "bg-surface-container-low text-on-surface border-outline-variant",
  success: "bg-success-container text-on-success-container border-transparent",
  warning: "bg-warning-container text-on-warning-container border-transparent",
  error: "bg-error-container text-on-error-container border-transparent",
  info: "bg-soft-mint text-on-soft-mint border-transparent",
} as const;

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: keyof typeof badgeTones }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-label text-label-md whitespace-nowrap ${badgeTones[tone]}`}>
      {children}
    </span>
  );
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const initials = name
    .split(" ")
    .filter((w) => !w.startsWith("Dr."))
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
  const dims = size === "lg" ? "h-14 w-14 text-title-lg" : size === "sm" ? "h-8 w-8 text-label-md" : "h-10 w-10 text-label-lg";
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-md bg-primary font-label text-on-primary ${dims}`} aria-hidden="true">
      {initials}
    </span>
  );
}
