"use client";

import { useEffect, useState } from "react";
import { Field, input, Notice, Section } from "./settings-ui";
import { DATE_FORMATS } from "@/lib/profile-form";
import { currencyOptions } from "@/lib/money";
import { useWorkspace } from "../workspace-context";
import type { ProfileView } from "@/lib/profile-data";
import { useToast } from "@/components/toast";

const CURRENCY_CHOICES = currencyOptions();
const NETWORK_ERROR = "Oops, looks like your internet is not working. Check the connection and try again.";

/**
 * Display preferences on the clinic settings page. The currency belongs to the clinic, so only owners and
 * administrators can change it. The date format is each person's own, so it is saved on their profile.
 */
export default function DisplayPreferencesSection() {
  const { reload: reloadClinic } = useWorkspace();
  const toast = useToast();
  const [view, setView] = useState<ProfileView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dateFormat, setDateFormat] = useState("");
  const [currency, setCurrency] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/api/profile", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!alive) return;
        if (!res.ok) throw new Error(body?.error ?? "Could not load your display settings.");
        const v = body as ProfileView;
        setView(v);
        setDateFormat(v.dateFormat);
        setCurrency(v.currency);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (alive) setLoadError(err instanceof Error ? err.message : "Could not load your display settings.");
      });
    return () => {
      alive = false;
    };
  }, []);

  // Saves whatever changed. The date format goes to the person's profile, the currency to the clinic.
  const save = async (): Promise<boolean> => {
    if (!view) return false;
    let wrote = false;
    try {
      if (view.canEditCurrency && dateFormat !== view.dateFormat) {
        const res = await fetch("/api/workspace/date-format", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dateFormat }),
          cache: "no-store",
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          toast.error(body?.error ?? "Could not save the date format. Try again.");
          return false;
        }
        wrote = true;
        reloadClinic();
      }
      if (view.canEditCurrency && currency !== view.currency) {
        const res = await fetch("/api/workspace/currency", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ currency }),
          cache: "no-store",
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          toast.error(body?.error ?? "Could not save the currency. Try again.");
          return false;
        }
        wrote = true;
        reloadClinic();
      }
      setView((prev) => (prev ? { ...prev, dateFormat: view.canEditCurrency ? dateFormat : prev.dateFormat, currency } : prev));
      if (wrote) toast.success("Display preferences saved.");
      return true;
    } catch {
      toast.error(NETWORK_ERROR);
      return false;
    }
  };

  const description = "The currency and date format used for everyone in the clinic.";

  if (loadError) {
    return (
      <Section title="Display preferences" description={description}>
        <Notice tone="warning">{loadError}</Notice>
      </Section>
    );
  }

  if (!view) {
    return (
      <Section title="Display preferences" description={description}>
        <Notice>Loading your display settings…</Notice>
      </Section>
    );
  }

  return (
    <Section title="Display preferences" description={description} onSave={save}>
      <div className="grid grid-cols-1 gap-gutter-md xl:grid-cols-2">
        <Field
          label="Default currency"
          hint={
            view.canEditCurrency
              ? "Used for every amount in the clinic: bills, reports, fees, the booking page and patient bills."
              : "Only the clinic owner or an administrator can change this."
          }
        >
          <select value={currency} onChange={(e) => setCurrency(e.target.value)} disabled={!view.canEditCurrency} className={input}>
            {CURRENCY_CHOICES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Date format" hint={view.canEditCurrency ? "Used for every date in the clinic app, the patient portal and the public booking page." : "Only the clinic owner or an administrator can change this."}>
          <select value={dateFormat} onChange={(e) => setDateFormat(e.target.value)} disabled={!view.canEditCurrency} className={input}>
            {DATE_FORMATS.map((f) => (
              <option key={f} value={f}>
                {f === "DD/MM/YYYY" ? "DD/MM/YYYY (30/11/2026)" : f === "MM/DD/YYYY" ? "MM/DD/YYYY (11/30/2026)" : "YYYY-MM-DD (2026-11-30)"}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </Section>
  );
}
