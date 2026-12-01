"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "../ui";
import { Field, input, Notice } from "./settings-ui";
import { Skeleton } from "../skeleton";
import { useWorkspace } from "../workspace-context";

// Matches REASON_MAX in src/lib/deletion-request.ts (server-only, so it cannot be imported here).
const REASON_MAX = 500;

type OpenRequest = { id: string; reason: string | null; createdAt: string };
type Load = { status: "loading" } | { status: "error" } | { status: "ready"; request: OpenRequest | null; isOwner: boolean };

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/**
 * Asking for a clinic to be deleted. The owner files a request; the Swwasth team reviews it and
 * contacts the owner before anything is removed. The app never deletes the clinic itself.
 */
export default function DeletionRequestSection() {
  const { load: workspace } = useWorkspace();
  const clinicName = workspace.status === "ready" ? workspace.data.workspace.name : "this clinic";

  const [state, setState] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [dialog, setDialog] = useState(false);
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/workspace/deletion-request", { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (!active) return;
        if (!res.ok) {
          setState({ status: "error" });
          return;
        }
        setState({ status: "ready", request: body.request, isOwner: Boolean(body.isOwner) });
      } catch {
        if (active) setState({ status: "error" });
      }
    })();
    return () => {
      active = false;
    };
  }, [attempt]);

  const ready = state.status === "ready" ? state : null;

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/workspace/deletion-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, confirmed }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "Could not send the request. Try again.");
        return;
      }
      setState((s) => (s.status === "ready" ? { ...s, request: body } : s));
      setDialog(false);
      setReason("");
      setConfirmed(false);
      setNotice("Request sent. Our team will contact you by email before anything is removed.");
    } catch {
      setError("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/workspace/deletion-request", { method: "DELETE", cache: "no-store" });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setNotice(body?.error ?? "Could not withdraw the request. Try again.");
        return;
      }
      setState((s) => (s.status === "ready" ? { ...s, request: null } : s));
      setNotice("Your deletion request was withdrawn. Nothing was changed.");
    } catch {
      setNotice("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-lg border border-error/40 bg-surface" aria-label="Request deletion">
      <header className="border-b border-error/30 px-gutter-lg py-gutter-md">
        <h2 className="font-title text-title-md text-error">Request deletion of this clinic</h2>
        <p className="font-body text-body-sm text-on-surface-variant">
          Nothing is deleted from the app. A request goes to the Swwasth team, who check the legal retention rules and contact the clinic owner before anything is removed.
        </p>
      </header>

      <div className="flex flex-col gap-gutter-md p-gutter-lg">
        {notice && <Notice tone="success">{notice}</Notice>}

        {state.status === "loading" && (
          <div role="status" aria-busy="true" className="flex flex-col gap-3">
            <span className="sr-only">Loading deletion status</span>
            <Skeleton className="h-4 w-80 max-w-full" />
            <Skeleton className="h-9 w-40" />
          </div>
        )}

        {state.status === "error" && (
          <div className="flex flex-col items-start gap-gutter-sm">
            <p role="alert" className="font-body text-body-md text-error">Could not load the deletion status. Check your connection and try again.</p>
            <button
              type="button"
              onClick={() => {
                setState({ status: "loading" });
                setAttempt((n) => n + 1);
              }}
              className="rounded-sm border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low"
            >
              Try again
            </button>
          </div>
        )}

        {ready && ready.request && (
          <>
            <Notice tone="warning">
              Deletion requested on {dateFormat.format(new Date(ready.request.createdAt))}. Our team is reviewing it and will contact the clinic owner by email before anything is removed.
            </Notice>
            {ready.request.reason && (
              <p className="font-body text-body-sm text-on-surface-variant">
                Reason given: <span className="text-on-surface">{ready.request.reason}</span>
              </p>
            )}
            {ready.isOwner ? (
              <button
                type="button"
                disabled={busy}
                onClick={withdraw}
                className="w-fit rounded-sm border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
              >
                {busy ? "Withdrawing…" : "Withdraw request"}
              </button>
            ) : (
              <p className="font-body text-body-sm text-on-surface-variant">Only the clinic owner can withdraw this request.</p>
            )}
          </>
        )}

        {ready && !ready.request && ready.isOwner && (
          <>
            <Notice tone="warning">Export the data you need first, in the section above. Deletion cannot be undone once the team processes it.</Notice>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setDialog(true);
              }}
              className="w-fit inline-flex items-center gap-1.5 rounded-sm border border-error/60 px-gutter-md py-2 font-label text-label-lg text-error hover:bg-error-container/50"
            >
              <Icon name="delete" className="text-title-md" />
              Request deletion
            </button>
          </>
        )}

        {ready && !ready.request && !ready.isOwner && (
          <p className="font-body text-body-md text-on-surface-variant">Only the clinic owner can request deletion.</p>
        )}
      </div>

      {dialog && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 sm:items-center sm:p-gutter-md">
          <div role="dialog" aria-modal="true" aria-labelledby="deletion-title" className="saas-shadow flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-xl border border-outline-variant bg-surface sm:rounded-xl">
            <div className="flex items-start justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
              <h2 id="deletion-title" className="font-headline text-headline-md text-on-surface">
                Request deletion of {clinicName}?
              </h2>
              <button
                type="button"
                onClick={() => setDialog(false)}
                disabled={busy}
                aria-label="Close"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-surface-container-low text-on-surface hover:bg-surface-container disabled:opacity-50"
              >
                <Icon name="close" className="text-title-md" />
              </button>
            </div>

            <form onSubmit={send} className="flex min-h-0 flex-col">
              <div className="flex flex-col gap-gutter-md overflow-y-auto p-gutter-lg">
                <ol className="flex list-decimal flex-col gap-2 pl-5 font-body text-body-md text-on-surface">
                  <li>The Swwasth team reviews the request and checks the retention rules for your patients&apos; records.</li>
                  <li>We contact the clinic owner by email before anything is removed.</li>
                  <li>Once processed, the clinic, its outlets, staff accounts and patient records are deleted. This cannot be undone.</li>
                  <li>You can withdraw the request until it is processed.</li>
                </ol>

                <Field label="Reason (optional)" hint={`Helps us process the request. ${REASON_MAX} characters or fewer.`}>
                  <textarea rows={3} maxLength={REASON_MAX} value={reason} onChange={(e) => setReason(e.target.value)} className={`${input} resize-y`} />
                </Field>

                <label className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded-sm border-outline text-primary focus:ring-[3px] focus:ring-emerald/20"
                  />
                  I have exported the data I need, and I understand that deletion cannot be undone once the team processes it.
                </label>

                {error && (
                  <p role="alert" className="rounded-sm bg-error-container px-gutter-md py-2 font-body text-body-sm text-on-error-container">
                    {error}
                  </p>
                )}
              </div>

              <div className="flex flex-col-reverse gap-gutter-sm border-t border-outline-variant bg-background px-gutter-lg py-gutter-md sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setDialog(false)}
                  disabled={busy}
                  className="rounded-sm px-gutter-md py-2.5 font-label text-label-lg text-on-surface-variant hover:text-on-surface disabled:opacity-50"
                >
                  Keep my clinic
                </button>
                <button
                  type="submit"
                  disabled={busy || !confirmed}
                  className="rounded-sm bg-error px-gutter-lg py-2.5 font-label text-label-lg text-on-error hover:opacity-90 disabled:opacity-40"
                >
                  {busy ? "Sending…" : "Send request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
