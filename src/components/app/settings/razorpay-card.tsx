"use client";

import { useState, type FormEvent } from "react";
import { invalidateApi, useApi } from "@/lib/use-api";
import { Badge, Icon } from "../ui";
import { ConfirmDialog } from "../confirm-dialog";
import { Skeleton } from "../skeleton";
import { useDateFormatter } from "../workspace-context";
import { Field, Notice, input } from "./settings-ui";
import { useToast } from "@/components/toast";

type RazorpayView = {
  connected: boolean;
  keyIdMasked: string | null;
  mode: "test" | "live" | null;
  connectedAt: string | null;
  canManage: boolean;
};

const NETWORK_ERROR = "Oops, looks like your internet is not working. Check the connection and try again.";

/**
 * The webhook that lets Razorpay confirm a visit by itself, even if the patient closed the page after paying.
 * The address and secret are entered in the clinic's own Razorpay dashboard.
 */
function WebhookSetup() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState<{ url: string; secret: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // A failed first load has no details to show, so it stays inline. Other failures are toasts.
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  /** Loads the address and secret (GET), or makes new ones (POST). Returns an error message, or null on success. */
  const load = async (method: "GET" | "POST"): Promise<string | null> => {
    setBusy(true);
    try {
      const res = await fetch("/api/integrations/razorpay/webhook", { method, cache: "no-store" });
      const body = (await res.json().catch(() => null)) as { path?: string; secret?: string; error?: string } | null;
      if (!res.ok || !body?.path || !body.secret) {
        return body?.error ?? "Could not load the webhook details. Try again.";
      }
      setDetails({ url: `${window.location.origin}${body.path}`, secret: body.secret });
      return null;
    } catch {
      return NETWORK_ERROR;
    } finally {
      setBusy(false);
    }
  };

  const show = async () => {
    setOpen(true);
    if (!details) setLoadError(await load("GET"));
  };

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied.`);
    } catch {
      toast.error("Could not copy. Select the text and copy it instead.");
    }
  };

  return (
    <div className="flex flex-col gap-gutter-sm">
      {!open ? (
        <button type="button" onClick={show} className="w-fit font-label text-label-lg text-primary underline underline-offset-4">
          Set up automatic confirmation
        </button>
      ) : (
        <div className="flex flex-col gap-gutter-md rounded-md border border-outline-variant p-gutter-md">
          <div>
            <p className="font-title text-title-md text-on-surface">Automatic confirmation</p>
            <p className="font-body text-body-sm text-on-surface-variant">
              When a patient pays by card, Razorpay calls this address and the visit is confirmed, even if the patient closed the page before it finished. Without it, a card payment only confirms while the patient&apos;s page is still open.
            </p>
          </div>

          <ol className="flex list-decimal flex-col gap-1 pl-5 font-body text-body-sm text-on-surface">
            <li>In the Razorpay dashboard, open Settings, then Webhooks, and choose Add New Webhook.</li>
            <li>Paste the Webhook URL and the Secret below.</li>
            <li>Under Active Events, tick payment.captured, then save.</li>
          </ol>

          {loadError && <Notice tone="warning">{loadError}</Notice>}

          {details && (
            <dl className="flex flex-col gap-gutter-sm">
              <div className="flex flex-col gap-1">
                <dt className="font-label text-label-lg text-on-surface">Webhook URL</dt>
                <dd className="flex flex-wrap items-center gap-gutter-sm">
                  <code className="min-w-0 flex-1 break-all rounded-sm bg-surface-container-low px-gutter-sm py-1.5 font-body text-body-sm text-on-surface">{details.url}</code>
                  <button type="button" onClick={() => copy(details.url, "Webhook URL")} className="rounded-full border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                    Copy
                  </button>
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="font-label text-label-lg text-on-surface">Secret</dt>
                <dd className="flex flex-wrap items-center gap-gutter-sm">
                  <code className="min-w-0 flex-1 break-all rounded-sm bg-surface-container-low px-gutter-sm py-1.5 font-body text-body-sm text-on-surface">{details.secret}</code>
                  <button type="button" onClick={() => copy(details.secret, "Secret")} className="rounded-full border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                    Copy
                  </button>
                </dd>
              </div>
            </dl>
          )}

          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <p className="font-body text-body-sm text-on-surface-variant">Webhooks need the live site on a public https address. They do not reach a local development server.</p>
            {details && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmReset(true)}
                className="shrink-0 rounded-full border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
              >
                Create a new address
              </button>
            )}
          </div>
        </div>
      )}

      {confirmReset && (
        <ConfirmDialog
          title="Create a new webhook address?"
          body="The current address and secret stop working. You will need to paste the new ones into Razorpay."
          confirmLabel="Create new"
          busyLabel="Creating…"
          danger
          onConfirm={async () => {
            const failure = await load("POST");
            if (failure) return failure;
            setConfirmReset(false);
            return null;
          }}
          onClose={() => setConfirmReset(false)}
        />
      )}
    </div>
  );
}

/**
 * Settings, Integrations: the clinic's own Razorpay account. Once connected, payments the clinic takes through
 * Razorpay settle to the bank account set in that Razorpay dashboard. The secret is checked with Razorpay on
 * save and is never shown again.
 */
export default function RazorpayCard() {
  const { data, error, reload } = useApi<RazorpayView>("/api/integrations/razorpay");
  const fmtDate = useDateFormatter();
  const toast = useToast();
  const [keyId, setKeyId] = useState("");
  const [keySecret, setKeySecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const connect = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/integrations/razorpay", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyId, keySecret }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(body?.error ?? "Could not connect Razorpay. Try again.");
        return;
      }
      setKeyId("");
      setKeySecret("");
      toast.success("Razorpay connected. Payments you take through Razorpay will settle to your bank account.");
      invalidateApi("/api/integrations/razorpay");
      await reload();
    } catch {
      toast.error("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  /** Returns an error to show in the dialog, or null when the account has been disconnected. */
  const disconnect = async (): Promise<string | null> => {
    try {
      const res = await fetch("/api/integrations/razorpay", { method: "DELETE", cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok) return body?.error ?? "Could not disconnect Razorpay. Try again.";
      setConfirmDisconnect(false);
      toast.success("Razorpay disconnected. New payments will not go to that account until you connect again.");
      invalidateApi("/api/integrations/razorpay");
      void reload();
      return null;
    } catch {
      return "Oops, looks like your internet is not working. Check the connection and try again.";
    }
  };

  return (
    <section className="card-shadow mt-gutter-lg rounded-lg border border-outline-variant bg-surface" aria-label="Payments">
      <header className="border-b border-outline-variant px-gutter-lg py-gutter-md">
        <h2 className="font-title text-title-md text-on-surface">Payments</h2>
        <p className="font-body text-body-sm text-on-surface-variant">
          Take patient payments through your own Razorpay account. The money goes straight to the bank account set in your Razorpay dashboard. Swwasth never holds it.
        </p>
      </header>

      <div className="flex flex-col gap-gutter-md p-gutter-lg">
        {error && !data && <Notice tone="warning">{error}</Notice>}

        {!data ? (
          <Skeleton className="h-24 w-full" />
        ) : data.connected ? (
          <>
          <div className="flex flex-col gap-gutter-md rounded-md border border-outline-variant p-gutter-md sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-gutter-md">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-soft-mint text-primary">
                <Icon name="currency_rupee" className="text-title-lg" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <h3 className="font-title text-title-md text-on-surface">Razorpay</h3>
                  <Badge tone="success">Connected</Badge>
                  {data.mode === "test" && <Badge tone="neutral">Test mode</Badge>}
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Key {data.keyIdMasked}
                  {data.connectedAt ? ` · connected ${fmtDate(new Date(data.connectedAt))}` : ""}
                </p>
              </div>
            </div>
            {data.canManage && (
              <button
                type="button"
                onClick={() => setConfirmDisconnect(true)}
                className="shrink-0 rounded-full border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low"
              >
                Disconnect
              </button>
            )}
          </div>
          {data.canManage && <WebhookSetup />}
          </>
        ) : data.canManage ? (
          <form onSubmit={connect} noValidate className="flex flex-col gap-gutter-md">
            <p className="font-body text-body-sm text-on-surface-variant">
              In the Razorpay dashboard, open Account &amp; Settings, then API Keys, and generate a key. Test keys start with rzp_test_; use them first to try it out.
            </p>
            <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
              <Field label="Key ID">
                <input type="text" name="razorpayKeyId" autoComplete="off" spellCheck={false} value={keyId} onChange={(e) => setKeyId(e.target.value)} placeholder="rzp_test_…" className={input} />
              </Field>
              <Field label="Key Secret">
                <input type="password" name="razorpayKeySecret" autoComplete="new-password" spellCheck={false} value={keySecret} onChange={(e) => setKeySecret(e.target.value)} className={input} />
              </Field>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy || keyId.trim() === "" || keySecret.trim() === ""}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50"
              >
                <Icon name="link" className="text-title-md" />
                {busy ? "Checking the keys…" : "Connect Razorpay"}
              </button>
            </div>
          </form>
        ) : (
          <p className="font-body text-body-sm text-on-surface-variant">Razorpay is not connected yet. Only the clinic owner or an administrator can connect it.</p>
        )}
      </div>

      {confirmDisconnect && (
        <ConfirmDialog
          title="Disconnect Razorpay?"
          body="New payments will stop going to this Razorpay account. Payments already settled are not affected."
          confirmLabel="Disconnect"
          busyLabel="Disconnecting…"
          danger
          onConfirm={disconnect}
          onClose={() => setConfirmDisconnect(false)}
        />
      )}
    </section>
  );
}
