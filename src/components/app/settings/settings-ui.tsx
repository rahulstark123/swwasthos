"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "../ui";

export const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20 disabled:bg-surface-container-low disabled:text-on-surface-variant";

export function Field({ label, hint, children, className = "" }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1 font-label text-label-lg text-on-surface ${className}`}>
      {label}
      {children}
      {hint && <span className="font-body text-body-sm font-normal text-on-surface-variant">{hint}</span>}
    </label>
  );
}

/** A settings card with an optional Save button. Saving is UI-only until the backend exists. */
export function Section({
  title,
  description,
  children,
  saveLabel = "Save changes",
  onSave,
  action,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  saveLabel?: string;
  /** Resolves to false when the save failed, so the "Saved" message is not shown. */
  onSave?: () => void | Promise<boolean | void>;
  action?: ReactNode;
}) {
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  return (
    <section className="card-shadow rounded-lg border border-outline-variant bg-surface" aria-label={title}>
      <header className="flex flex-col gap-gutter-sm border-b border-outline-variant px-gutter-lg py-gutter-md sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-title text-title-md text-on-surface">{title}</h2>
          {description && <p className="font-body text-body-sm text-on-surface-variant">{description}</p>}
        </div>
        {action}
      </header>
      <div
        className="flex flex-col gap-gutter-md p-gutter-lg"
        onChangeCapture={() => setSaved(false)}
        onClickCapture={(e) => {
          if ((e.target as HTMLElement).closest("[data-dirty]")) setSaved(false);
        }}
      >
        {children}
      </div>
      {onSave && (
        <footer className="flex items-center justify-end gap-gutter-md border-t border-outline-variant px-gutter-lg py-gutter-sm">
          {saved && (
            <span role="status" className="flex items-center gap-1 font-body text-body-sm text-success">
              <Icon name="check_circle" className="text-title-md" />
              Saved on this screen
            </span>
          )}
          <button
            type="button"
            disabled={pending}
            onClick={async () => {
              setPending(true);
              try {
                const outcome = await onSave();
                if (outcome !== false) setSaved(true);
              } finally {
                setPending(false);
              }
            }}
            className="rounded-full bg-primary px-gutter-lg py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-60"
          >
            {pending ? "Saving…" : saveLabel}
          </button>
        </footer>
      )}
    </section>
  );
}

export function Toggle({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string; disabled?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-gutter-md">
      <div>
        <p className="font-label text-label-lg text-on-surface">{label}</p>
        {description && <p className="font-body text-body-sm text-on-surface-variant">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        data-dirty
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors duration-state-change disabled:opacity-50 ${checked ? "bg-primary" : "bg-surface-container-high"}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-all duration-state-change ${checked ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warning" | "success"; children: ReactNode }) {
  const style = {
    info: "bg-surface-container-low text-on-surface-variant",
    warning: "bg-warning-container text-on-warning-container",
    success: "bg-success-container text-on-success-container",
  }[tone];
  return (
    <p className={`flex items-start gap-2 rounded-sm px-gutter-md py-2 font-body text-body-sm ${style}`}>
      <Icon name={tone === "warning" ? "warning" : tone === "success" ? "check_circle" : "info"} className="mt-0.5 text-title-md" />
      <span>{children}</span>
    </p>
  );
}
