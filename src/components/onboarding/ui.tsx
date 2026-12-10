"use client";

import type { ReactNode } from "react";
import { FieldError, fieldLabel, inputClass, primaryButton } from "@/components/auth/auth-shell";
import { COUNTRY_OPTIONS } from "@/lib/phone";

export type StepInfo = { id: string; title: string; description: string };

/** Progress across the top of the wizard: one segment per step, plus a short label. */
export function Progress({ steps, index }: { steps: StepInfo[]; index: number }) {
  return (
    <div className="flex flex-col gap-gutter-sm">
      <div className="flex items-center justify-between font-label text-label-md text-on-surface-variant">
        <span>
          Step {index + 1} of {steps.length}
        </span>
        <span>{steps[index].title}</span>
      </div>
      <ol className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label="Setup progress">
        {steps.map((s, i) => (
          <li
            key={s.id}
            aria-current={i === index ? "step" : undefined}
            className={`h-1.5 rounded-full transition-colors duration-state-change ${i <= index ? "bg-emerald" : "bg-surface-container-high"}`}
          />
        ))}
      </ol>
    </div>
  );
}

/** Card with the step heading, the step's fields, and Back / Continue buttons. */
export function StepFrame({
  steps,
  index,
  children,
  onBack,
  onNext,
  nextLabel = "Continue",
  busy = false,
  banner,
}: {
  steps: StepInfo[];
  index: number;
  children: ReactNode;
  onBack?: () => void;
  onNext: () => void;
  nextLabel?: string;
  busy?: boolean;
  banner?: ReactNode;
}) {
  const step = steps[index];
  return (
    <section className="saas-shadow flex flex-col gap-gutter-xl rounded-xl border border-outline-variant bg-surface p-gutter-xl">
      <Progress steps={steps} index={index} />
      <div className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-md text-on-surface">{step.title}</h1>
        <p className="font-body text-body-md text-on-surface-variant">{step.description}</p>
      </div>
      {banner}
      <div className="flex flex-col gap-gutter-lg">{children}</div>
      <div className="flex flex-col-reverse gap-gutter-sm border-t border-outline-variant pt-gutter-lg sm:flex-row sm:items-center sm:justify-between">
        {onBack && index > 0 ? (
          <button
            type="button"
            onClick={onBack}
            disabled={busy}
            className="rounded-sm px-gutter-md py-3 font-label text-label-lg text-on-surface-variant hover:text-on-surface disabled:opacity-60"
          >
            Back
          </button>
        ) : (
          <span />
        )}
        <button type="button" onClick={onNext} disabled={busy} className={`${primaryButton} sm:w-auto sm:min-w-[200px] sm:px-gutter-xl`}>
          {nextLabel}
        </button>
      </div>
    </section>
  );
}

/** Label, input and error message as one unit. The input is passed in as children with an id. */
export function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={fieldLabel}>
        {label}
      </label>
      {children}
      {hint && !error && <p className="font-body text-body-sm text-on-surface-variant">{hint}</p>}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

/** Attributes that link an input to its error and set its invalid state. */
export function a11y(id: string, error?: string) {
  return {
    id,
    "aria-invalid": error ? (true as const) : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  };
}

export const textInput = (error?: string, extra = "") => inputClass(!!error, extra);

/**
 * Phone number for any country: a country selector (flag, dial code, name) and the number beside it.
 * The stored value is E.164, built on save from the country and the number typed here.
 */
export function PhoneField({
  id,
  label,
  country,
  national,
  onCountry,
  onNational,
  error,
  hint,
}: {
  id: string;
  label: string;
  country: string;
  national: string;
  onCountry: (code: string) => void;
  onNational: (value: string) => void;
  error?: string;
  hint?: string;
}) {
  const countrySelectClass =
    "w-36 shrink-0 appearance-none truncate rounded-sm border border-outline bg-surface px-gutter-sm py-3 font-body text-body-md text-on-surface focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20 sm:w-44";
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={fieldLabel}>
        {label}
      </label>
      <div className="flex gap-gutter-sm">
        <select
          aria-label={`${label}: country`}
          value={country}
          onChange={(e) => onCountry(e.target.value)}
          className={countrySelectClass}
        >
          {COUNTRY_OPTIONS.map((c) => (
            <option key={c.code} value={c.code}>
              {c.flag} {c.dial} {c.name}
            </option>
          ))}
        </select>
        <input
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="Phone number"
          value={national}
          onChange={(e) => onNational(e.target.value)}
          className={textInput(error, "min-w-0 flex-1")}
          {...a11y(id, error)}
        />
      </div>
      {hint && !error && <p className="font-body text-body-sm text-on-surface-variant">{hint}</p>}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

/** Small toggle-style choice (days of the week, options). */
export function Choice({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`min-w-[3.25rem] rounded-full border px-gutter-md py-2 font-label text-label-lg transition-colors duration-state-change ${
        pressed ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface text-on-surface-variant hover:border-outline"
      }`}
    >
      {children}
    </button>
  );
}

/** Read-only summary row for the review step. */
export function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-1 gap-0.5 border-b border-outline-variant py-gutter-sm last:border-b-0 sm:grid-cols-[180px_1fr] sm:gap-gutter-md">
      <dt className="font-label text-label-lg text-on-surface-variant">{label}</dt>
      <dd className="font-body text-body-md text-on-surface">{value || "Not added"}</dd>
    </div>
  );
}
