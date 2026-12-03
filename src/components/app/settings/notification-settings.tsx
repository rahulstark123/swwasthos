"use client";

import { useEffect, useState } from "react";
import { Field, input, Notice, Section, Toggle } from "./settings-ui";
import { useToast } from "@/components/toast";

export default function NotificationSettings() {
  const toast = useToast();
  const [team, setTeam] = useState({ newBooking: true, approval: true, cancellation: true });
  const [quiet, setQuiet] = useState({ on: true, from: "21:00", to: "08:00" });
  const [alertsReady, setAlertsReady] = useState(false);
  // Only a failed load is shown here; a failed save is a toast.
  const [loadError, setLoadError] = useState<string | null>(null);

  // Each person's own alert choices, as saved on the server.
  useEffect(() => {
    let alive = true;
    fetch("/api/notifications/preferences", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!alive) return;
        if (!res.ok) throw new Error(body?.error ?? "Could not load your alert settings.");
        const a = body.alerts as { newBooking: boolean; approval: boolean; cancellation: boolean };
        setTeam({ newBooking: a.newBooking, approval: a.approval, cancellation: a.cancellation });
        setAlertsReady(true);
      })
      .catch((err: unknown) => {
        if (alive) setLoadError(err instanceof Error ? err.message : "Could not load your alert settings.");
      });
    return () => {
      alive = false;
    };
  }, []);

  // Saves only after the server confirms, so the "Saved" message is true.
  const saveAlerts = async (): Promise<boolean> => {
    if (!alertsReady) return false;
    try {
      const res = await fetch("/api/notifications/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alerts: team }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(body?.error ?? "Could not save. Try again.");
        return false;
      }
      toast.success("Alert settings saved.");
      return true;
    } catch {
      toast.error("Oops, looks like your internet is not working. Check the connection and try again.");
      return false;
    }
  };

  return (
    <>
      <Section title="Alerts for you" description="Shown in the bell at the top of the screen when they happen." onSave={saveAlerts}>
        {loadError && <Notice tone="warning">{loadError}</Notice>}
        {!alertsReady && !loadError && <Notice>Loading your alert settings…</Notice>}
        <Toggle checked={team.newBooking} onChange={(v) => setTeam({ ...team, newBooking: v })} label="New online booking" />
        <Toggle checked={team.approval} onChange={(v) => setTeam({ ...team, approval: v })} label="A booking needs approval" description="For services where the clinic confirms each booking." />
        <Toggle checked={team.cancellation} onChange={(v) => setTeam({ ...team, cancellation: v })} label="A patient cancels or reschedules" />
      </Section>

      <Section title="Quiet hours" description="No reminders or follow-up messages go to patients during these hours." onSave={() => {}}>
        <Toggle checked={quiet.on} onChange={(v) => setQuiet({ ...quiet, on: v })} label="Pause patient messages at night" />
        {quiet.on && (
          <div className="flex flex-wrap items-end gap-gutter-sm">
            <Field label="From" className="w-[150px]">
              <input type="time" value={quiet.from} onChange={(e) => setQuiet({ ...quiet, from: e.target.value })} className={input} />
            </Field>
            <Field label="Until" className="w-[150px]">
              <input type="time" value={quiet.to} onChange={(e) => setQuiet({ ...quiet, to: e.target.value })} className={input} />
            </Field>
          </div>
        )}
      </Section>
    </>
  );
}
