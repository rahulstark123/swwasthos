"use client";

import { useState } from "react";
import { Card, CardHeader, Icon } from "../ui";
import { useCurrentOutlet } from "../outlet-switcher";
import {
  addDaysISO,
  availability as seedAvailability,
  bookingRules as seedRules,
  bookingTypes,
  dayLabelLong,
  daysOff as seedDaysOff,
  formatTime12,
  locationName,
  MOCK_NOW,
  ONLINE,
  slotsFor,
  type Availability,
  type BookingRules,
  type DayOff,
  type TimeRange,
} from "@/lib/booking-data";
import { doctors, outlets } from "@/lib/mock-data";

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

export default function AvailabilityTab() {
  const outlet = useCurrentOutlet();
  const outletDoctors = doctors.filter((d) => outlet.doctorIds.includes(d.id));
  const [pickedDoctor, setDoctorId] = useState(outletDoctors[0]?.id ?? "");
  const doctorId = outlet.doctorIds.includes(pickedDoctor) ? pickedDoctor : (outletDoctors[0]?.id ?? "");
  const locations = [...outlets.filter((o) => o.doctorIds.includes(doctorId)).map((o) => o.id), ONLINE];
  const [pickedLoc, setLoc] = useState<string>(outlet.id);
  const locationId = locations.includes(pickedLoc) ? pickedLoc : locations[0];

  const [avail, setAvail] = useState<Availability[]>(seedAvailability);
  const [rules, setRules] = useState<Record<string, BookingRules>>(seedRules);
  const [off, setOff] = useState<DayOff[]>(seedDaysOff);
  const [newOff, setNewOff] = useState({ date: addDaysISO(MOCK_NOW.date, 7), reason: "" });
  const [saved, setSaved] = useState(false);

  const schedule = avail.find((a) => a.doctorId === doctorId && a.locationId === locationId);
  const weekly = schedule?.weekly ?? {};
  const rule = rules[doctorId] ?? { minNoticeHours: 2, maxDaysAhead: 30, bufferMin: 5 };
  const myOff = off.filter((o) => o.doctorId === doctorId).sort((a, b) => a.date.localeCompare(b.date));

  const changed = () => setSaved(false);
  const setDay = (day: number, ranges: TimeRange[]) => {
    changed();
    setAvail((list) => {
      const exists = list.some((a) => a.doctorId === doctorId && a.locationId === locationId);
      const next = { ...weekly, [day]: ranges };
      if (!ranges.length) delete next[day];
      return exists
        ? list.map((a) => (a.doctorId === doctorId && a.locationId === locationId ? { ...a, weekly: next } : a))
        : [...list, { doctorId, locationId, weekly: next }];
    });
  };
  const setRule = (patch: Partial<BookingRules>) => {
    changed();
    setRules((r) => ({ ...r, [doctorId]: { ...rule, ...patch } }));
  };

  // Live preview of the next free slots, using the doctor's first booking type that fits this location.
  const previewType = bookingTypes.find(
    (t) => t.doctorId === doctorId && (locationId === ONLINE ? t.modes.some((m) => m !== "in-clinic") : t.modes.includes("in-clinic") && t.outletIds.includes(locationId)),
  );
  const preview = previewType
    ? Array.from({ length: 14 }, (_, i) => addDaysISO(MOCK_NOW.date, i))
        .map((date) => ({ date, slots: slotsFor({ type: previewType, locationId, date, avail, rules, off }) }))
        .filter((d) => d.slots.length)
        .slice(0, 3)
    : [];

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface p-gutter-md md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <label className="flex items-center gap-2 font-label text-label-lg text-on-surface">
            Doctor
            <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className={select}>
              {outletDoctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 font-label text-label-lg text-on-surface">
            Hours for
            <select value={locationId} onChange={(e) => setLoc(e.target.value)} className={select}>
              {locations.map((l) => (
                <option key={l} value={l}>
                  {l === ONLINE ? "Online (video and phone)" : locationName(l)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          onClick={() => setSaved(true)}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-sm bg-primary px-gutter-lg py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover"
        >
          <Icon name={saved ? "check" : "save"} className="text-title-md" />
          {saved ? "Saved on this screen" : "Save availability"}
        </button>
      </div>

      <div className="grid grid-cols-1 items-start gap-gutter-lg xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={`Weekly hours · ${locationId === ONLINE ? "Online" : locationName(locationId)}`} />
          <ul className="divide-y divide-outline-variant">
            {weekDays.map(({ d, label }) => {
              const ranges = weekly[d] ?? [];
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
                        {r.end <= r.start && <span className="font-label text-label-md text-error">End must be after start</span>}
                        <button type="button" aria-label={`Remove ${label} range ${i + 1}`} onClick={() => setDay(d, ranges.filter((_, j) => j !== i))} className="inline-flex h-9 w-9 items-center justify-center rounded-sm text-on-surface-variant hover:bg-error-container hover:text-on-error-container">
                          <Icon name="delete" className="text-title-md" />
                        </button>
                      </div>
                    ))}
                    {on && (
                      <button
                        type="button"
                        onClick={() => setDay(d, [...ranges, { start: "14:00", end: "16:00" }])}
                        className="inline-flex w-fit items-center gap-1 font-label text-label-md text-primary hover:underline"
                      >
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
                <select value={rule.minNoticeHours} onChange={(e) => setRule({ minNoticeHours: Number(e.target.value) })} className={select}>
                  {[0, 1, 2, 4, 12, 24, 48].map((h) => (
                    <option key={h} value={h}>
                      {h === 0 ? "No notice needed" : `${h} hour${h > 1 ? "s" : ""} before`}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
                Patients can book up to
                <select value={rule.maxDaysAhead} onChange={(e) => setRule({ maxDaysAhead: Number(e.target.value) })} className={select}>
                  {[7, 14, 30, 60, 90].map((d) => (
                    <option key={d} value={d}>
                      {d} days ahead
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
                Gap between appointments
                <select value={rule.bufferMin} onChange={(e) => setRule({ bufferMin: Number(e.target.value) })} className={select}>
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

          <Card>
            <CardHeader title="Days off" />
            <div className="flex flex-col gap-gutter-sm p-gutter-lg">
              {myOff.length === 0 && <p className="font-body text-body-md text-on-surface-variant">No days off planned.</p>}
              <ul className="flex flex-col gap-gutter-sm">
                {myOff.map((o) => (
                  <li key={o.date} className="flex items-center justify-between gap-gutter-sm rounded-sm bg-surface-container-low px-gutter-md py-2">
                    <span>
                      <span className="block font-label text-label-lg text-on-surface">{dayLabelLong(o.date)}</span>
                      <span className="block font-body text-body-sm text-on-surface-variant">{o.reason || "Unavailable"}</span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove day off ${o.date}`}
                      onClick={() => {
                        changed();
                        setOff((l) => l.filter((x) => !(x.doctorId === doctorId && x.date === o.date)));
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                    >
                      <Icon name="close" className="text-title-md" />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-sm">
                <input type="date" aria-label="Day off date" min={MOCK_NOW.date} value={newOff.date} onChange={(e) => setNewOff({ ...newOff, date: e.target.value })} className={select} />
                <input aria-label="Reason" value={newOff.reason} onChange={(e) => setNewOff({ ...newOff, reason: e.target.value })} placeholder="Reason (only the clinic sees this)" className={select} />
                <button
                  type="button"
                  disabled={!newOff.date || myOff.some((o) => o.date === newOff.date)}
                  onClick={() => {
                    changed();
                    setOff((l) => [...l, { doctorId, date: newOff.date, reason: newOff.reason.trim() }]);
                    setNewOff({ ...newOff, reason: "" });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-sm border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
                >
                  <Icon name="event_busy" className="text-title-md" />
                  Add day off
                </button>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Next available slots" />
            <div className="flex flex-col gap-gutter-md p-gutter-lg">
              {!previewType ? (
                <p className="font-body text-body-md text-on-surface-variant">No booking type uses these hours yet.</p>
              ) : preview.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-variant">No free slots in the next 14 days with these hours.</p>
              ) : (
                <>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    What patients see for &ldquo;{previewType.name}&rdquo; ({previewType.durationMin} min), updated as you edit.
                  </p>
                  {preview.map((d) => (
                    <div key={d.date}>
                      <p className="font-label text-label-md text-on-surface">{dayLabelLong(d.date)}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {d.slots.slice(0, 6).map((s) => (
                          <span key={s} className="rounded-sm bg-soft-mint px-2 py-0.5 font-label text-label-md tabular-nums text-on-soft-mint">
                            {formatTime12(s)}
                          </span>
                        ))}
                        {d.slots.length > 6 && <span className="px-1 font-label text-label-md text-on-surface-variant">+{d.slots.length - 6} more</span>}
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
