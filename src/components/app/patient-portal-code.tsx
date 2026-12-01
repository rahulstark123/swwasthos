"use client";

import { useState } from "react";
import { Icon } from "@/components/app/ui";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/**
 * Gives a patient a one-time code so they can link their portal login to this record.
 * The code is shown here once. Making a new code stops the old one from working.
 */
export default function PatientPortalCode({ patientId, patientName, className = "" }: { patientId: string; patientName: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<{ code: string; expiresAt: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const issue = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/patients/${patientId}/portal-code`, { method: "POST", cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "Could not create a code. Try again.");
        return;
      }
      setCode({ code: body.code, expiresAt: body.expiresAt });
    } catch {
      setError("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    setOpen(false);
    setCode(null);
    setError(null);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Portal code for ${patientName}`}
        className={`inline-flex items-center gap-1 rounded-sm border border-outline-variant bg-surface px-2.5 py-1 font-label text-label-md text-on-surface hover:bg-surface-container-low ${className}`}
      >
        <Icon name="link" className="text-[16px]" />
        Portal code
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 sm:items-center sm:p-gutter-md">
          <div role="dialog" aria-modal="true" aria-labelledby="portal-code-title" className="saas-shadow w-full max-w-md rounded-t-xl border border-outline-variant bg-surface p-gutter-xl sm:rounded-xl">
            <div className="flex items-start justify-between gap-gutter-md">
              <h2 id="portal-code-title" className="font-headline text-headline-md text-on-surface">Portal code for {patientName}</h2>
              <button type="button" onClick={close} aria-label="Close" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-surface-container-low text-on-surface hover:bg-surface-container">
                <Icon name="close" className="text-title-md" />
              </button>
            </div>

            {code ? (
              <div className="mt-gutter-lg flex flex-col gap-gutter-md">
                <p className="font-body text-body-md text-on-surface-variant">Give this code to the patient. They enter it under &ldquo;Link your health record&rdquo; in the patient portal.</p>
                <p aria-live="polite" className="rounded-md bg-background px-gutter-lg py-gutter-md text-center font-mono text-headline-md tracking-widest text-on-surface">
                  {code.code}
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Works once. Expires on {dateFormat.format(new Date(code.expiresAt))}. Making a new code stops this one from working.
                </p>
              </div>
            ) : (
              <div className="mt-gutter-lg flex flex-col gap-gutter-md">
                <p className="font-body text-body-md text-on-surface-variant">
                  This creates a one-time code. The patient uses it to see their own appointments, prescriptions, bills and results in the portal.
                </p>
                {error && (
                  <p role="alert" className="rounded-sm bg-error-container px-gutter-md py-2 font-body text-body-sm text-on-error-container">
                    {error}
                  </p>
                )}
              </div>
            )}

            <div className="mt-gutter-lg flex justify-end gap-gutter-sm">
              {!code && (
                <button type="button" onClick={issue} disabled={busy} className="rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50">
                  {busy ? "Creating…" : "Create code"}
                </button>
              )}
              <button type="button" onClick={close} className="rounded-sm border border-outline-variant px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                {code ? "Done" : "Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
