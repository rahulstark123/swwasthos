"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Card, Icon } from "@/components/app/ui";

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-mono text-title-md uppercase tracking-widest text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";

/** Shown until the patient's login is linked to their clinic record. */
export default function LinkRecord() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/portal/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error ?? "Could not link your record. Try again.");
        return;
      }
      router.refresh();
    } catch {
      setError("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-gutter-lg">
      <div>
        <h1 className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">Link your health record</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Your clinic gives you a one-time code, usually at the front desk or in a message. Enter it here to see your appointments, prescriptions, bills and results.
        </p>
      </div>

      <Card className="p-gutter-xl">
        <form onSubmit={submit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
            Clinic code
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="XXXX-XXXX"
              maxLength={12}
              aria-describedby="link-help"
              className={input}
            />
          </label>
          <p id="link-help" className="font-body text-body-sm text-on-surface-variant">
            Codes work once and expire after 7 days. Ask your clinic for a new one if it has expired.
          </p>
          {error && (
            <p role="alert" className="flex items-start gap-2 rounded-sm bg-error-container px-gutter-md py-2 font-body text-body-sm text-on-error-container">
              <Icon name="error" className="mt-0.5 text-title-md" />
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy || code.trim().length < 8}
            className="w-fit rounded-sm bg-primary px-gutter-xl py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50"
          >
            {busy ? "Linking…" : "Link my record"}
          </button>
        </form>
      </Card>
    </div>
  );
}
