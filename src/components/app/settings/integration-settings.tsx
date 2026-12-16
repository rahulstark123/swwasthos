"use client";

import { useEffect, useRef, useState } from "react";
import { invalidateApi, useApi } from "@/lib/use-api";
import { Badge, Icon } from "../ui";
import { Notice } from "./settings-ui";
import { Skeleton } from "../skeleton";
import { useDateFormatter } from "../workspace-context";
import { useToast } from "@/components/toast";
import RazorpayCard from "./razorpay-card";
import UpiCard from "./upi-card";

type Status = { configured: boolean; connected: boolean; accountEmail: string | null; connectedAt: string | null };
type Integrations = { google: Status; zoho: Status };
type Key = keyof Integrations;

const CARDS: { key: Key; name: string; blurb: string }[] = [
  { key: "google", name: "Google Meet", blurb: "Video visits get a Meet link from your own Google account, added to your Google Calendar." },
  { key: "zoho", name: "Zoho Meeting", blurb: "Video visits get a meeting room from your own Zoho account." },
];

const RESULT_TEXT: Record<string, { tone: "success" | "warning"; text: string }> = {
  "connected=google": { tone: "success", text: "Google account connected. Video services can now use Google Meet." },
  "connected=zoho": { tone: "success", text: "Zoho account connected. Video services can now use Zoho Meeting." },
  "error=declined": { tone: "warning", text: "The connection was cancelled. Nothing was changed." },
  "error=state": { tone: "warning", text: "That sign-in link expired or did not come from this page. Try connecting again." },
  "error=exchange": { tone: "warning", text: "The provider did not confirm the connection. Try again in a minute." },
  "error=not-set-up": { tone: "warning", text: "This connection is not set up for your clinic yet. Contact Swwasth support." },
  "error=no-clinic": { tone: "warning", text: "No clinic is linked to this account." },
  "error=unknown": { tone: "warning", text: "Unknown connection." },
};

/**
 * Settings, Integrations: each clinician connects their own Google or Zoho account, so the video
 * services they provide can use it. Without one, video visits use Swwasth's built-in video.
 */
export default function IntegrationSettings({ result }: { result: string | null }) {
  const { data, error, reload } = useApi<Integrations>("/api/integrations");
  const fmtDate = useDateFormatter();
  const toast = useToast();
  const shownResult = useRef<string | null>(null);
  const [busy, setBusy] = useState<Key | null>(null);

  // The outcome of a connect attempt, sent back from the provider, is announced once per arrival.
  useEffect(() => {
    if (!result || shownResult.current === result) return;
    shownResult.current = result;
    const r = RESULT_TEXT[result];
    if (!r) return;
    if (r.tone === "success") toast.success(r.text);
    else toast.error(r.text);
  }, [result, toast]);

  const disconnect = async (key: Key, name: string) => {
    setBusy(key);
    try {
      const res = await fetch(`/api/integrations/${key}`, { method: "DELETE", cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(body?.error ?? "Could not disconnect. Try again.");
        return;
      }
      toast.success(`${name} disconnected. Video services set to it now use Swwasth video.`);
      invalidateApi("/api/booking-types");
      await reload();
    } catch {
      toast.error("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
    <section className="card-shadow rounded-lg border border-outline-variant bg-surface" aria-label="Integrations">
      <header className="border-b border-outline-variant px-gutter-lg py-gutter-md">
        <h2 className="font-title text-title-md text-on-surface">Video call accounts</h2>
        <p className="font-body text-body-sm text-on-surface-variant">
          Connect your own account to run video visits on it. If you connect nothing, video visits use Swwasth video, which needs no setup.
        </p>
      </header>

      <div className="flex flex-col gap-gutter-md p-gutter-lg">
        {error && !data && <Notice tone="warning">{error}</Notice>}

        <ul className="flex flex-col gap-gutter-md">
          {CARDS.map(({ key, name, blurb }) => {
            const s = data?.[key];
            return (
              <li key={key} className="flex flex-col gap-gutter-md rounded-md border border-outline-variant p-gutter-md sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-gutter-md">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-soft-mint text-primary">
                    <Icon name="videocam" className="text-title-lg" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <h3 className="font-title text-title-md text-on-surface">{name}</h3>
                      {s?.connected && <Badge tone="success">Connected</Badge>}
                      {s && !s.connected && !s.configured && <Badge tone="neutral">Coming soon</Badge>}
                    </div>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {s?.connected ? `${s.accountEmail ?? "Account"} · connected ${s.connectedAt ? fmtDate(new Date(s.connectedAt)) : ""}` : blurb}
                    </p>
                  </div>
                </div>
                <div className="shrink-0">
                  {!s ? (
                    <Skeleton className="h-9 w-28" />
                  ) : s.connected ? (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => disconnect(key, name)}
                      className="rounded-full border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
                    >
                      {busy === key ? "Disconnecting…" : "Disconnect"}
                    </button>
                  ) : s.configured ? (
                    // A full page visit, not client navigation: the browser must follow the redirect to the provider.
                    <a
                      href={`/api/integrations/${key}/start`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-primary px-gutter-md py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover"
                    >
                      <Icon name="link" className="text-title-md" />
                      Connect
                    </a>
                  ) : (
                    <span className="font-body text-body-sm text-on-surface-variant">Not available yet</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <p className="flex items-start gap-1.5 font-body text-body-sm text-on-surface-variant">
          <Icon name="check_circle" className="text-title-md text-primary" />
          Swwasth only asks to create meetings and calendar events. It never reads your email or other files, and you can disconnect at any time.
        </p>
      </div>
    </section>
    <RazorpayCard />
    <UpiCard />
    </>
  );
}
