"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, CardHeader, Icon } from "../ui";
import { Skeleton } from "../skeleton";
import { useCurrentOutlet } from "../outlet-switcher";
import { useDateFormatter } from "../workspace-context";
import { useToast } from "@/components/toast";
import { OFFLINE_MESSAGE, invalidateApi, loadApi, useApi } from "@/lib/use-api";

type TimeRange = { start: string; end: string };
type Weekly = Record<string, TimeRange[]>;
type Rules = { minNoticeHours: number; maxDaysAhead: number; bufferMin: number };
type DayOff = { id: string; date: string; reason: string };
type AvailabilityData = {
  today: string;
  doctors: { id: string; name: string; speciality: string }[];
  doctorId: string | null;
  locations: { id: string; name: string }[];
  hours: Record<string, Weekly>;
  rules: Rules;
  daysOff: DayOff[];
};

const ENDPOINT = "/api/availability";
const ONLINE = "online";

const select =
  "rounded-sm border border-outline bg-surface px-gutter-md py-2 font-body text-body-md text-on-surface focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
const timeInput =
  "w-[120px] rounded-sm border border-outline bg-surface px-gutter-sm py-1.5 font-body text-body-md tabular-nums text-on-surface focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";

// Monday first, as most clinics plan their week.
const weekDays = [
  { d: 1, label: "Monday" },
  { d: 2, label: "Tuesday" },
  { d: 3, label: "Wednesday" },
  { d: 4, label: "Thursday" },
  { d: 5, label: "Friday" },
  { d: 6, label: "Saturday" },
  { d: 0, label: "Sunday" },
];

/** Sends a change to the server. Returns null on success, or the message to show. */
async function send(method: "PUT" | "POST" | "DELETE", url: string, body?: unknown): Promise<string | null> {
  try {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    if (res.ok) return null;
    const json = (await res.json().catch(() => null)) as { error?: string } | null;
    return json?.error ?? "Could not save. Try again.";
  } catch {
    return OFFLINE_MESSAGE;
  }
}

/** The first problem with the weekly hours on screen, or null when they can be saved. */
function hoursProblem(weekly: Weekly): string | null {
  for (const ranges of Object.values(weekly)) {
    for (const r of ranges) {
      if (!r.start || !r.end || r.end <= r.start) return "Each end time must be after its start time.";
    }
    const sorted = [...ranges].sort((a, b) => a.start.localeCompare(b.start));
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].start < sorted[i - 1].end) return "Time ranges on the same day must not overlap.";
    }
  }
  return null;
}

/** A stable text form of the hours and rules, used to tell whether anything changed. */
const snapshot = (weekly: Weekly, rules: Rules) =>
  JSON.stringify({
    weekly: Object.keys(weekly)
      .sort()
      .map((k) => [k, weekly[k]])
      .filter(([, v]) => (v as TimeRange[]).length > 0),
    rules,
  });

const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" });

export default function AvailabilityTab() {
  const outlet = useCurrentOutlet();
  const [pickedDoctor, setPickedDoctor] = useState<string | null>(null);
  const [pickedLocation, setPickedLocation] = useState<string | null>(null);
  const url = pickedDoctor ? `${ENDPOINT}?doctorId=${encodeURIComponent(pickedDoctor)}` : ENDPOINT;
  const api = useApi<AvailabilityData>(url);
  const data = api.data;

  if (!data) {
    if (api.error) {
      return (
        <Card>
          <div className="flex flex-col items-start gap-gutter-sm p-gutter-lg">
            <p className="font-body text-body-md text-on-surface">{api.error}</p>
            <button type="button" onClick={() => void api.reload()} className="rounded-full border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
              Try again
            </button>
          </div>
        </Card>
      );
    }
    return (
      <div className="flex flex-col gap-gutter-lg">
        <Skeleton className="h-16 rounded-lg" />
        <Skeleton className="h-96 rounded-lg" />
      </div>
    );
  }

  if (data.doctors.length === 0) {
    return (
      <Card>
        <div className="flex flex-col items-start gap-gutter-sm p-gutter-lg">
          <p className="font-headline text-headline-md text-on-surface">No doctors yet</p>
          <p className="font-body text-body-md text-on-surface-variant">Add a doctor in Staff first, then set their hours here.</p>
          <Link href="/staff" className="font-label text-label-lg text-primary hover:underline">
            Go to Staff
          </Link>
        </div>
      </Card>
    );
  }

  const doctorId = data.doctorId ?? data.doctors[0].id;
  const location = data.locations.find((l) => l.id === pickedLocation) ?? data.locations.find((l) => l.id === outlet.id) ?? data.locations[0];
  const locationId = location?.id ?? ONLINE;
  const locationName = locationId === ONLINE ? "Online" : (location?.name ?? "");
  const refresh = () => loadApi(url);
  const onSaved = async () => {
    invalidateApi(ENDPOINT);
    await loadApi(url);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface p-gutter-md md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <label className="flex items-center gap-2 font-label text-label-lg text-on-surface">
            Doctor
            <select value={doctorId} onChange={(e) => setPickedDoctor(e.target.value)} className={select}>
              {data.doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} · {d.speciality}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 font-label text-label-lg text-on-surface">
            Hours for
            <select value={locationId} onChange={(e) => setPickedLocation(e.target.value)} className={select}>
              {data.locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {api.error && <p className="font-body text-body-sm text-error">{api.error}</p>}
      </div>

      <HoursEditor
        key={`${doctorId}|${locationId}`}
        doctorId={doctorId}
        locationId={locationId}
        locationName={locationName}
        weekly={data.hours[locationId] ?? {}}
        rules={data.rules}
        today={data.today}
        daysOff={data.daysOff}
        onSaved={onSaved}
        refresh={refresh}
      />
    </div>
  );
}

type EditorProps = {
  doctorId: string;
  locationId: string;
  locationName: string;
  weekly: Weekly;
  rules: Rules;
  today: string;
  daysOff: DayOff[];
  onSaved: () => Promise<void>;
  refresh: () => Promise<void>;
};

/** Edits one doctor at one location. The draft starts from the saved data and is re-based after each save. */
function HoursEditor({ doctorId, locationId, locationName, weekly, rules, today, daysOff, onSaved, refresh }: EditorProps) {
  const toast = useToast();
  const [saved, setSaved] = useState({ weekly, rules });
  const [draftWeekly, setDraftWeekly] = useState<Weekly>(weekly);
  const [draftRules, setDraftRules] = useState<Rules>(rules);
  const [saving, setSaving] = useState(false);

  const dirty = snapshot(draftWeekly, draftRules) !== snapshot(saved.weekly, saved.rules);
  const problem = hoursProblem(draftWeekly);

  const setDay = (day: number, ranges: TimeRange[]) => {
    setDraftWeekly((w) => {
      const next = { ...w, [String(day)]: ranges };
      if (!ranges.length) delete next[String(day)];
      return next;
    });
  };
  const setRule = (patch: Partial<Rules>) => {
    setDraftRules((r) => ({ ...r, ...patch }));
  };

  const save = async () => {
    setSaving(true);
    const failure = await send("PUT", ENDPOINT, { doctorId, locationId, weekly: draftWeekly, rules: draftRules });
    setSaving(false);
    if (failure) {
      toast.error(failure);
      return;
    }
    setSaved({ weekly: draftWeekly, rules: draftRules });
    toast.success("Saved. Patients see these hours on your booking page.");
    await onSaved();
  };

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-gutter-lg xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={`Weekly hours · ${locationName}`} />
          <ul className="divide-y divide-outline-variant">
            {weekDays.map(({ d, label }) => {
              const ranges = draftWeekly[String(d)] ?? [];
              const on = ranges.length > 0;
              return (
                <li key={d} className="flex flex-col gap-gutter-sm px-gutter-lg py-gutter-md sm:flex-row sm:items-start">
                  <div className="flex w-40 shrink-0 items-center gap-gutter-sm pt-1">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={`${label} available`}
                      onClick={() => setDay(d, on ? [] : [{ start: "09:00", end: "13:00" }])}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-state-change ${on ? "bg-primary" : "bg-surface-container-high"}`}
                    >
                      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-all duration-state-change ${on ? "left-[22px]" : "left-0.5"}`} />
                    </button>
                    <span className={`font-label text-label-lg ${on ? "text-on-surface" : "text-on-surface-variant"}`}>{label}</span>
                  </div>
                  <div className="flex flex-1 flex-col gap-gutter-sm">
                    {!on && <p className="pt-1.5 font-body text-body-md text-on-surface-variant">Unavailable</p>}
                    {ranges.map((r, i) => (
                      <div key={i} className="flex flex-wrap items-center gap-gutter-sm">
                        <input type="time" aria-label={`${label} start ${i + 1}`} value={r.start} onChange={(e) => setDay(d, ranges.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))} className={timeInput} />
                        <span className="text-on-surface-variant">to</span>
                        <input type="time" aria-label={`${label} end ${i + 1}`} value={r.end} onChange={(e) => setDay(d, ranges.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))} className={timeInput} />
                        {r.end && r.start && r.end <= r.start && <span className="font-label text-label-md text-error">End must be after start</span>}
                        <button type="button" aria-label={`Remove ${label} range ${i + 1}`} onClick={() => setDay(d, ranges.filter((_, j) => j !== i))} className="inline-flex h-9 w-9 items-center justify-center rounded-sm text-on-surface-variant hover:bg-error-container hover:text-on-error-container">
                          <Icon name="delete" className="text-title-md" />
                        </button>
                      </div>
                    ))}
                    {on && (
                      <button type="button" onClick={() => setDay(d, [...ranges, { start: "14:00", end: "16:00" }])} className="inline-flex w-fit items-center gap-1 font-label text-label-md text-primary hover:underline">
                        <Icon name="add" className="text-title-md" />
                        Add hours (e.g. after a lunch break)
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="flex flex-col gap-gutter-lg">
          <Card>
            <CardHeader title="Booking rules" />
            <div className="flex flex-col gap-gutter-md p-gutter-lg">
              <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
                Minimum notice
                <select value={draftRules.minNoticeHours} onChange={(e) => setRule({ minNoticeHours: Number(e.target.value) })} className={select}>
                  {[0, 1, 2, 4, 12, 24, 48].map((h) => (
                    <option key={h} value={h}>
                      {h === 0 ? "No notice needed" : `${h} hour${h > 1 ? "s" : ""} before`}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
                Patients can book up to
                <select value={draftRules.maxDaysAhead} onChange={(e) => setRule({ maxDaysAhead: Number(e.target.value) })} className={select}>
                  {[7, 14, 30, 60, 90].map((d) => (
                    <option key={d} value={d}>
                      {d} days ahead
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
                Gap between appointments
                <select value={draftRules.bufferMin} onChange={(e) => setRule({ bufferMin: Number(e.target.value) })} className={select}>
                  {[0, 5, 10, 15].map((m) => (
                    <option key={m} value={m}>
                      {m === 0 ? "No gap" : `${m} minutes`}
                    </option>
                  ))}
                </select>
              </label>
              <p className="font-body text-body-sm text-on-surface-variant">Rules apply to all of this doctor&apos;s locations. A doctor is never double-booked across outlets or online.</p>
            </div>
          </Card>

          <DaysOffCard doctorId={doctorId} today={today} daysOff={daysOff} refresh={refresh} />
        </div>
      </div>

      <div className="sticky bottom-0 z-10 flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface p-gutter-md shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <p role="status" className="font-body text-body-md text-on-surface-variant">
          {problem && dirty ? <span className="text-error">{problem}</span> : dirty ? "Unsaved changes" : "No changes"}
        </p>
        <button
          type="button"
          onClick={() => void save()}
          disabled={!dirty || !!problem || saving}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-gutter-lg py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50"
        >
          <Icon name="save" className="text-title-md" />
          {saving ? "Saving…" : "Save availability"}
        </button>
      </div>
    </>
  );
}

function DaysOffCard({ doctorId, today, daysOff, refresh }: { doctorId: string; today: string; daysOff: DayOff[]; refresh: () => Promise<void> }) {
  const fmtDate = useDateFormatter();
  const toast = useToast();
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const add = async () => {
    setBusy(true);
    const failure = await send("POST", `${ENDPOINT}/days-off`, { doctorId, date, reason });
    setBusy(false);
    if (failure) {
      toast.error(failure);
      return;
    }
    setDate("");
    setReason("");
    await refresh();
  };

  const remove = async (id: string) => {
    const failure = await send("DELETE", `${ENDPOINT}/days-off?doctorId=${encodeURIComponent(doctorId)}&id=${encodeURIComponent(id)}`);
    if (failure) {
      toast.error(failure);
      return;
    }
    await refresh();
  };

  return (
    <Card>
      <CardHeader title="Days off" />
      <div className="flex flex-col gap-gutter-sm p-gutter-lg">
        {daysOff.length === 0 && <p className="font-body text-body-md text-on-surface-variant">No days off planned.</p>}
        <ul className="flex flex-col gap-gutter-sm">
          {daysOff.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-gutter-sm rounded-sm bg-surface-container-low px-gutter-md py-2">
              <span>
                <span className="block font-label text-label-lg text-on-surface">{weekdayOf(o.date)}, {fmtDate(o.date)}</span>
                <span className="block font-body text-body-sm text-on-surface-variant">{o.reason || "Unavailable"}</span>
              </span>
              <button type="button" aria-label={`Remove day off ${o.date}`} onClick={() => void remove(o.id)} className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-on-surface-variant hover:bg-error-container hover:text-on-error-container">
                <Icon name="close" className="text-title-md" />
              </button>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-sm">
          <input type="date" aria-label="Day off date" min={today} value={date} onChange={(e) => setDate(e.target.value)} className={select} />
          <input aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="Reason (only the clinic sees this)" className={select} />
          <button
            type="button"
            disabled={!date || busy}
            onClick={() => void add()}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
          >
            <Icon name="event_busy" className="text-title-md" />
            {busy ? "Adding…" : "Add day off"}
          </button>
        </div>
      </div>
    </Card>
  );
}
