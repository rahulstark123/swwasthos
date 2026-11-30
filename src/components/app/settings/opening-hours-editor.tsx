"use client";

import { WEEK, DEFAULT_SESSION, MAX_SESSIONS_PER_DAY, type OpeningHours, type TimeRange } from "@/lib/opening-hours";

const timeClass =
  "w-32 rounded-sm border border-outline bg-surface px-gutter-sm py-2 font-body text-body-md text-on-surface focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";

/**
 * Weekly opening times for a location: switch each day on or off, set its start and end, and add a
 * second session (for example after a lunch break).
 */
export default function OpeningHoursEditor({ value, onChange, error }: { value: OpeningHours; onChange: (v: OpeningHours) => void; error?: string }) {
  const setDay = (day: number, sessions: TimeRange[]) => {
    const next: OpeningHours = { ...value };
    if (sessions.length) next[String(day)] = sessions;
    else delete next[String(day)];
    onChange(next);
  };
  const update = (day: number, index: number, patch: Partial<TimeRange>) => {
    setDay(day, (value[String(day)] ?? []).map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  return (
    <fieldset className="flex flex-col gap-2" aria-invalid={error ? true : undefined}>
      <legend className={`mb-1 font-label text-label-lg ${error ? "text-error" : "text-on-surface"}`}>Opening hours</legend>
      <ul className="flex flex-col gap-2">
        {WEEK.map((d) => {
          const sessions = value[String(d.n)] ?? [];
          const open = sessions.length > 0;
          return (
            <li key={d.n} className="rounded-md border border-outline-variant bg-surface p-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <label className="flex cursor-pointer items-center gap-gutter-sm font-label text-label-lg text-on-surface">
                  <input type="checkbox" checked={open} onChange={(e) => setDay(d.n, e.target.checked ? [{ ...DEFAULT_SESSION }] : [])} className="h-4 w-4 rounded-sm border-outline text-primary focus:ring-[3px] focus:ring-emerald/20" />
                  {d.name}
                </label>
                {!open && <span className="font-body text-body-sm text-on-surface-variant">Closed</span>}
              </div>
              {open && (
                <div className="mt-2 flex flex-col gap-2">
                  {sessions.map((s, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2">
                      <input type="time" aria-label={`${d.name}, session ${i + 1}: opens at`} value={s.from} onChange={(e) => update(d.n, i, { from: e.target.value })} className={timeClass} />
                      <span className="font-body text-body-sm text-on-surface-variant">to</span>
                      <input type="time" aria-label={`${d.name}, session ${i + 1}: closes at`} value={s.to} onChange={(e) => update(d.n, i, { to: e.target.value })} className={timeClass} />
                      {sessions.length > 1 && (
                        <button type="button" onClick={() => setDay(d.n, sessions.filter((_, j) => j !== i))} className="font-label text-label-md text-on-surface-variant hover:text-error">
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                  {sessions.length < MAX_SESSIONS_PER_DAY && (
                    <button type="button" onClick={() => setDay(d.n, [...sessions, { from: "17:00", to: "20:00" }])} className="self-start font-label text-label-md text-primary hover:underline">
                      + Add a second time
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {error && <p className="font-body text-body-sm text-error">{error}</p>}
    </fieldset>
  );
}
