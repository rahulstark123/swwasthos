"use client";

import { useState, type FormEvent } from "react";
import { invalidateApi, useApi } from "@/lib/use-api";
import { Icon } from "../ui";
import { Skeleton } from "../skeleton";
import QrUpload from "../qr-upload";
import { Field, Notice, input } from "./settings-ui";
import { useToast } from "@/components/toast";

type UpiView = { upiId: string | null; upiQr: string | null; canManage: boolean };

/**
 * Settings, Integrations: the clinic's UPI ID and QR code. Patients who pay by UPI send money straight to these.
 * New booking types start with them, and each booking type can use its own.
 */
export default function UpiCard() {
  const { data, error, reload } = useApi<UpiView>("/api/integrations/upi");
  // Edits made on this screen. null / undefined means "as saved": a QR left undefined is not sent, so it is kept.
  const [draftId, setDraftId] = useState<string | null>(null);
  const [draftQr, setDraftQr] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const toast = useToast();

  const shownId = draftId ?? data?.upiId ?? "";
  const shownQr = draftQr !== undefined ? draftQr : (data?.upiQr ?? null);
  const dirty = draftId !== null || draftQr !== undefined;

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy || !dirty) return;
    setBusy(true);
    setFieldError(null);
    try {
      const res = await fetch("/api/integrations/upi", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        // An unchanged QR is left out, so the saved one is kept.
        body: JSON.stringify(draftQr === undefined ? { upiId: shownId } : { upiId: shownId, upiQr: draftQr }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setFieldError(body?.fieldErrors?.upiId ?? body?.fieldErrors?.upiQr ?? null);
        toast.error(body?.error ?? "Could not save the UPI details. Try again.");
        return;
      }
      setDraftId(null);
      setDraftQr(undefined);
      toast.success("UPI details saved. New booking types will start with them.");
      invalidateApi("/api/booking-types");
      invalidateApi("/api/integrations/upi");
      await reload();
    } catch {
      toast.error("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card-shadow mt-gutter-lg rounded-lg border border-outline-variant bg-surface" aria-label="UPI">
      <header className="border-b border-outline-variant px-gutter-lg py-gutter-md">
        <h2 className="font-title text-title-md text-on-surface">UPI</h2>
        <p className="font-body text-body-sm text-on-surface-variant">
          Save your UPI ID or QR code once. Booking types that take UPI use them, and each service can use its own.
        </p>
      </header>

      <div className="flex flex-col gap-gutter-md p-gutter-lg">
        {error && !data && <Notice tone="warning">{error}</Notice>}

        {!data ? (
          <Skeleton className="h-28 w-full" />
        ) : !data.canManage ? (
          <p className="font-body text-body-sm text-on-surface-variant">
            {data.upiId ? `UPI ID ${data.upiId}` : "No UPI ID saved yet."} {data.upiQr ? "A QR code is saved." : ""} Only the clinic owner or an administrator can change these.
          </p>
        ) : (
          <form onSubmit={save} noValidate className="flex flex-col gap-gutter-md">
            <Field label="UPI ID">
              <input
                type="text"
                value={shownId}
                onChange={(e) => {
                  setDraftId(e.target.value);
                  setFieldError(null);
                }}
                placeholder="yourname@okbank"
                autoComplete="off"
                spellCheck={false}
                className={input}
              />
            </Field>
            {fieldError && <span role="alert" className="font-body text-body-sm text-error">{fieldError}</span>}

            <div className="flex flex-col gap-1">
              <span className="font-label text-label-lg text-on-surface">QR code</span>
              <QrUpload id="upi-settings-qr" value={shownQr} storedOnServer={false} onChange={(v) => setDraftQr(v)} disabled={busy} />
            </div>

            <div className="flex items-center justify-end gap-gutter-sm">
              {dirty && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftId(null);
                    setDraftQr(undefined);
                    setFieldError(null);
                  }}
                  disabled={busy}
                  className="rounded-sm px-gutter-md py-2.5 font-label text-label-lg text-on-surface-variant hover:text-on-surface disabled:opacity-50"
                >
                  Discard changes
                </button>
              )}
              <button
                type="submit"
                disabled={busy || !dirty}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50"
              >
                <Icon name="check" className="text-title-md" />
                {busy ? "Saving…" : "Save UPI details"}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
