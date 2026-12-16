"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Card } from "@/components/app/ui";
import { rememberActiveRecord } from "@/lib/portal-records";
import { useToast } from "@/components/toast";

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-mono text-title-md uppercase tracking-widest text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";

/** Links a login to a clinic record. Shown until the first link, and from "Link another doctor" afterwards. */
export default function LinkRecord({ another = false }: { another?: boolean }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/portal/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(body?.error ?? "Could not link your record. Try again.");
        return;
      }
      // Show the record that was just linked.
      if (body?.patientId) rememberActiveRecord(body.patientId);
      router.push("/portal");
      router.refresh();
    } catch {
      toast.error("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-gutter-lg">
      <div>
        <h1 className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">{another ? "Link another doctor" : "Link your health record"}</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          {another
            ? "Enter the 8-digit patient code from the other clinic or doctor. Each one you link appears in the menu at the top of the portal."
            : "Your clinic gave you an 8-digit patient code. Enter it once to see your appointments, prescriptions, bills and results."}
        </p>
      </div>

      <Card className="p-gutter-xl">
        <form onSubmit={submit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
            Patient code
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              inputMode="numeric"
              placeholder="1234-5678"
              maxLength={12}
              aria-describedby="link-help"
              className={input}
            />
          </label>
          <p id="link-help" className="font-body text-body-sm text-on-surface-variant">
            You only need to enter this once. If it does not work, check the digits or ask your clinic.
          </p>
          <button
            type="submit"
            disabled={busy || code.trim().length < 8}
            className="w-fit rounded-full bg-primary px-gutter-xl py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50"
          >
            {busy ? "Linking…" : "Link my record"}
          </button>
        </form>
      </Card>
    </div>
  );
}
