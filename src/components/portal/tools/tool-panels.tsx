"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Card, CardHeader, Icon } from "@/components/app/ui";
import { dateOf, dayLabel, keepRecent, lastDays, newId, timeOf, todayKey, useStored } from "./store";

const field =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
const primary =
  "inline-flex items-center gap-1.5 rounded-sm bg-primary px-gutter-md py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50";
const quiet =
  "inline-flex items-center gap-1.5 rounded-sm border border-outline-variant bg-surface px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50";
const iconButton =
  "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low hover:text-error";

/* Shared pieces */

export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)} className="h-3 w-full overflow-hidden rounded-full bg-surface-container-high">
      <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="font-body text-body-md text-on-surface-variant">{children}</p>;
}

/** A simple list of dated events, newest first. */
function Timeline({ items, empty }: { items: { id: string; when: string; text: string }[]; empty: string }) {
  if (items.length === 0) return <Empty>{empty}</Empty>;
  return (
    <ol className="flex flex-col">
      {items.map((e) => (
        <li key={e.id} className="relative flex gap-gutter-md border-l-2 border-outline-variant py-2 pl-gutter-md">
          <span aria-hidden="true" className="absolute -left-[5px] top-3 h-2 w-2 rounded-full bg-primary" />
          <span className="w-24 shrink-0 font-label text-label-md text-on-surface-variant">{e.when}</span>
          <span className="min-w-0 font-body text-body-md text-on-surface">{e.text}</span>
        </li>
      ))}
    </ol>
  );
}

/** Last n days as rows with a bar, for quick comparison. */
function DayBars({ rows, max, unit }: { rows: { key: string; value: number }[]; max: number; unit: string }) {
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[7.5rem_1fr_4.5rem] items-center gap-gutter-sm">
          <span className="font-label text-label-md text-on-surface-variant">{dayLabel(r.key)}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-surface-container-high">
            <span className="block h-full rounded-full bg-primary" style={{ width: `${max > 0 ? Math.min(100, (r.value / max) * 100) : 0}%` }} />
          </span>
          <span className="text-right font-body text-body-sm text-on-surface">
            {r.value} {unit}
          </span>
        </li>
      ))}
    </ul>
  );
}

/* 1. Water */

export const WATER_GOAL = 8;

export function WaterPanel() {
  const [water, setWater] = useStored<Record<string, string[]>>("tools.water", {});
  const today = todayKey();
  const glasses = water[today] ?? [];

  const add = () => setWater(keepRecent({ ...water, [today]: [...glasses, new Date().toISOString()] }));
  const undo = () => setWater({ ...water, [today]: glasses.slice(0, -1) });

  const rows = lastDays(14).map((key) => ({ key, value: (water[key] ?? []).length }));
  const timeline = [...glasses].reverse().map((at, i) => ({ id: at, when: timeOf(at), text: `Glass ${glasses.length - i}` }));

  return (
    <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
      <Card>
        <CardHeader title="Today" />
        <div className="flex flex-col gap-gutter-md p-gutter-lg">
          <p className="font-headline text-title-lg text-on-surface">
            {glasses.length} of {WATER_GOAL} glasses
          </p>
          <Progress value={glasses.length} max={WATER_GOAL} label="Glasses of water today" />
          <div className="flex flex-wrap gap-gutter-sm">
            <button type="button" onClick={add} className={primary}>
              <Icon name="water_drop" className="text-title-md" />
              Add a glass
            </button>
            <button type="button" disabled={glasses.length === 0} onClick={undo} className={quiet}>
              Undo last glass
            </button>
          </div>
          {glasses.length >= WATER_GOAL && <p className="font-body text-body-md text-on-surface-variant">Well done. You reached your goal today.</p>}
        </div>
      </Card>

      <Card>
        <CardHeader title="Today's timeline" />
        <div className="p-gutter-lg">
          <Timeline items={timeline} empty="No glasses logged yet today." />
        </div>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader title="Last 14 days" />
        <div className="p-gutter-lg">
          <DayBars rows={rows} max={WATER_GOAL} unit="glasses" />
        </div>
      </Card>
    </div>
  );
}

/* 2. Walking */

export const WALK_GOAL = 30;
type Walk = { id: string; at: string; minutes: number };

export function WalkingPanel() {
  const [walks, setWalks] = useStored<Record<string, Walk[]>>("tools.walking", {});
  const today = todayKey();
  const todays = walks[today] ?? [];
  const total = todays.reduce((sum, w) => sum + w.minutes, 0);

  const add = (minutes: number) => setWalks(keepRecent({ ...walks, [today]: [...todays, { id: newId(), at: new Date().toISOString(), minutes }] }));
  const startOver = () => setWalks({ ...walks, [today]: [] });

  const rows = lastDays(14).map((key) => ({ key, value: (walks[key] ?? []).reduce((s, w) => s + w.minutes, 0) }));
  const timeline = [...todays].reverse().map((w) => ({ id: w.id, when: timeOf(w.at), text: `${w.minutes} minute walk` }));

  return (
    <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
      <Card>
        <CardHeader title="Today" />
        <div className="flex flex-col gap-gutter-md p-gutter-lg">
          <p className="font-headline text-title-lg text-on-surface">
            {total} of {WALK_GOAL} minutes
          </p>
          <Progress value={total} max={WALK_GOAL} label="Minutes walked today" />
          <div className="flex flex-wrap gap-gutter-sm">
            {[5, 10, 15].map((m) => (
              <button key={m} type="button" onClick={() => add(m)} className={quiet}>
                <Icon name="directions_walk" className="text-title-md" />
                Add {m} min
              </button>
            ))}
            <button type="button" disabled={todays.length === 0} onClick={startOver} className={quiet}>
              Start over
            </button>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Today's timeline" />
        <div className="p-gutter-lg">
          <Timeline items={timeline} empty="No walks logged yet today." />
        </div>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader title="Last 14 days" />
        <div className="p-gutter-lg">
          <DayBars rows={rows} max={WALK_GOAL} unit="min" />
        </div>
      </Card>
    </div>
  );
}

/* 3. Medicines */

type Slot = "morning" | "afternoon" | "evening" | "night";
const SLOTS: { value: Slot; label: string }[] = [
  { value: "morning", label: "Morning" },
  { value: "afternoon", label: "Afternoon" },
  { value: "evening", label: "Evening" },
  { value: "night", label: "Night" },
];
type Medicine = { id: string; name: string; slot: Slot };
type Taken = { id: string; at: string };

export function MedicinesPanel() {
  const [medicines, setMedicines] = useStored<Medicine[]>("tools.medicines", []);
  const [taken, setTaken] = useStored<Record<string, Taken[]>>("tools.taken", {});
  const [name, setName] = useState("");
  const [slot, setSlot] = useState<Slot>("morning");
  const today = todayKey();
  const todays = taken[today] ?? [];
  const isTaken = (id: string) => todays.some((t) => t.id === id);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    setMedicines([...medicines, { id: newId(), name: clean, slot }]);
    setName("");
  };
  const remove = (id: string) => setMedicines(medicines.filter((m) => m.id !== id));
  const toggle = (id: string) =>
    setTaken(keepRecent({ ...taken, [today]: isTaken(id) ? todays.filter((t) => t.id !== id) : [...todays, { id, at: new Date().toISOString() }] }));

  const ordered = SLOTS.flatMap((s) => medicines.filter((m) => m.slot === s.value));
  const nameOf = (id: string) => medicines.find((m) => m.id === id)?.name ?? "Removed medicine";
  const timeline = [...todays].reverse().map((t) => ({ id: `${t.id}-${t.at}`, when: timeOf(t.at), text: `Took ${nameOf(t.id)}` }));
  const rows = lastDays(14).map((key) => ({ key, value: (taken[key] ?? []).length }));
  const most = Math.max(1, ...rows.map((r) => r.value));

  return (
    <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
      <Card>
        <CardHeader title="My medicines" />
        <div className="flex flex-col gap-gutter-md p-gutter-lg">
          {ordered.length === 0 ? (
            <Empty>Add the medicines you take. You can tick them off each day.</Empty>
          ) : (
            <ul className="flex flex-col divide-y divide-outline-variant">
              {ordered.map((m) => (
                <li key={m.id} className="flex items-center gap-gutter-md py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-label text-label-lg text-on-surface">{m.name}</span>
                    <span className="block font-body text-body-sm text-on-surface-variant">{SLOTS.find((s) => s.value === m.slot)?.label}</span>
                  </span>
                  <button type="button" aria-label={`Remove ${m.name}`} onClick={() => remove(m.id)} className={iconButton}>
                    <Icon name="delete" className="text-title-md" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={add} className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md sm:flex-row">
            <label className="flex flex-1 flex-col gap-1 font-label text-label-lg text-on-surface">
              Medicine name
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Vitamin D tablet" className={field} />
            </label>
            <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
              When
              <select value={slot} onChange={(e) => setSlot(e.target.value as Slot)} className={field}>
                {SLOTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" disabled={!name.trim()} className={`${primary} self-end`}>
              <Icon name="add" className="text-title-md" />
              Add
            </button>
          </form>
        </div>
      </Card>

      <Card>
        <CardHeader title="Today" />
        <div className="flex flex-col gap-gutter-md p-gutter-lg">
          {ordered.length === 0 ? (
            <Empty>No medicines yet.</Empty>
          ) : (
            <>
              <p className="font-headline text-title-lg text-on-surface">
                {ordered.filter((m) => isTaken(m.id)).length} of {ordered.length} taken
              </p>
              <ul className="flex flex-col divide-y divide-outline-variant">
                {ordered.map((m) => (
                  <li key={m.id}>
                    <label className="flex cursor-pointer items-center gap-gutter-md py-2.5">
                      <input type="checkbox" checked={isTaken(m.id)} onChange={() => toggle(m.id)} className="h-5 w-5 shrink-0 accent-primary" />
                      <span className={`font-label text-label-lg ${isTaken(m.id) ? "text-on-surface-variant line-through" : "text-on-surface"}`}>{m.name}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="Today's timeline" />
        <div className="p-gutter-lg">
          <Timeline items={timeline} empty="Nothing ticked off yet today." />
        </div>
      </Card>

      <Card>
        <CardHeader title="Last 14 days" />
        <div className="p-gutter-lg">
          <DayBars rows={rows} max={most} unit="taken" />
        </div>
      </Card>
    </div>
  );
}

/* 4. How I feel */

export const MOODS = [
  { id: "great", label: "Great" },
  { id: "good", label: "Good" },
  { id: "okay", label: "Okay" },
  { id: "low", label: "Not well" },
] as const;
type MoodId = (typeof MOODS)[number]["id"];

export function FeelingPanel() {
  const [moods, setMoods] = useStored<Record<string, MoodId>>("tools.moods", {});
  const today = todayKey();
  const current = moods[today];
  const label = (id?: MoodId) => MOODS.find((m) => m.id === id)?.label;

  const pick = (id: MoodId) => setMoods(keepRecent({ ...moods, [today]: id }));
  const days = lastDays(14);
  const timeline = [...days]
    .reverse()
    .filter((k) => moods[k])
    .map((k) => ({ id: k, when: dayLabel(k), text: label(moods[k]) ?? "" }));

  return (
    <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
      <Card>
        <CardHeader title="Today" />
        <div className="flex flex-col gap-gutter-md p-gutter-lg">
          <p className="font-body text-body-md text-on-surface">{current ? `You picked “${label(current)}” today.` : "Pick how you feel today."}</p>
          <div role="group" aria-label="How I feel today" className="flex flex-wrap gap-gutter-sm">
            {MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={current === m.id}
                onClick={() => pick(m.id)}
                className={`rounded-full px-gutter-md py-2 font-label text-label-lg ${
                  current === m.id ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant hover:bg-surface-container-low"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Recent days" />
        <div className="p-gutter-lg">
          <Timeline items={timeline} empty="No days picked yet. Your picks will show here." />
        </div>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader title="Last 14 days" />
        <ul className="grid grid-cols-7 gap-gutter-sm p-gutter-lg text-center">
          {days.map((k) => (
            <li key={k} className="flex flex-col items-center gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">{dateOf(`${k}T12:00:00`)}</span>
              <span className={`font-body text-body-sm ${moods[k] ? "text-on-surface" : "text-outline"}`}>{label(moods[k]) ?? "–"}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

/* 5. Questions for my visit */

type Question = { id: string; text: string; createdAt: string; askedAt: string | null };

export function QuestionsPanel() {
  const [questions, setQuestions] = useStored<Question[]>("tools.questions", []);
  const [text, setText] = useState("");

  const add = (e: FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    setQuestions([...questions, { id: newId(), text: clean, createdAt: new Date().toISOString(), askedAt: null }]);
    setText("");
  };
  const toggle = (id: string) =>
    setQuestions(questions.map((q) => (q.id === id ? { ...q, askedAt: q.askedAt ? null : new Date().toISOString() } : q)));
  const remove = (id: string) => setQuestions(questions.filter((q) => q.id !== id));

  const open = questions.filter((q) => !q.askedAt);
  const timeline = questions
    .flatMap((q) => [
      { id: `${q.id}-added`, at: q.createdAt, text: `Added: ${q.text}` },
      ...(q.askedAt ? [{ id: `${q.id}-asked`, at: q.askedAt, text: `Asked: ${q.text}` }] : []),
    ])
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((e) => ({ id: e.id, when: `${dateOf(e.at)}, ${timeOf(e.at)}`, text: e.text }));

  return (
    <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
      <Card>
        <CardHeader title="To ask on my next visit" />
        <div className="flex flex-col gap-gutter-md p-gutter-lg">
          {open.length === 0 ? (
            <Empty>No open questions. Add one below.</Empty>
          ) : (
            <ul className="flex flex-col divide-y divide-outline-variant">
              {open.map((q) => (
                <li key={q.id} className="flex items-start gap-gutter-md py-2.5">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-gutter-md">
                    <input type="checkbox" checked={false} onChange={() => toggle(q.id)} aria-label={`Mark asked: ${q.text}`} className="mt-1 h-5 w-5 shrink-0 accent-primary" />
                    <span className="min-w-0 font-body text-body-md text-on-surface">{q.text}</span>
                  </label>
                  <button type="button" aria-label="Remove this question" onClick={() => remove(q.id)} className={iconButton}>
                    <Icon name="delete" className="text-title-md" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={add} className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md sm:flex-row">
            <label className="flex flex-1 flex-col gap-1 font-label text-label-lg text-on-surface">
              New question
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder="e.g. Can I take this with food?" className={field} />
            </label>
            <button type="submit" disabled={!text.trim()} className={`${primary} self-end`}>
              <Icon name="add" className="text-title-md" />
              Add
            </button>
          </form>
        </div>
      </Card>

      <Card>
        <CardHeader title="Asked already" />
        <div className="flex flex-col gap-gutter-sm p-gutter-lg">
          {questions.filter((q) => q.askedAt).length === 0 ? (
            <Empty>Questions you have asked will be listed here.</Empty>
          ) : (
            questions
              .filter((q) => q.askedAt)
              .map((q) => (
                <div key={q.id} className="flex items-start gap-gutter-md py-1">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-gutter-md">
                    <input type="checkbox" checked onChange={() => toggle(q.id)} aria-label={`Mark not asked: ${q.text}`} className="mt-1 h-5 w-5 shrink-0 accent-primary" />
                    <span className="min-w-0 font-body text-body-md text-on-surface-variant line-through">{q.text}</span>
                  </label>
                </div>
              ))
          )}
        </div>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader title="Timeline" />
        <div className="p-gutter-lg">
          <Timeline items={timeline} empty="Nothing here yet." />
        </div>
      </Card>
    </div>
  );
}

/* 6. Weight */

type WeightEntry = { id: string; at: string; kg: number };

function weightWords(heightCm: number, kg: number) {
  const m = heightCm / 100;
  const value = kg / (m * m);
  if (value < 18.5) return "Below the usual healthy range for your height.";
  if (value < 25) return "In the usual healthy range for your height.";
  return "Above the usual healthy range for your height.";
}

export function WeightPanel() {
  const [entries, setEntries] = useStored<WeightEntry[]>("tools.weight", []);
  const [height, setHeight] = useStored<number | null>("tools.height", null);
  const [kg, setKg] = useState("");
  const [heightInput, setHeightInput] = useState("");

  const sorted = [...entries].sort((a, b) => a.at.localeCompare(b.at));
  const latest = sorted[sorted.length - 1];
  const first = sorted[0];
  const change = latest && first && sorted.length > 1 ? Math.round((latest.kg - first.kg) * 10) / 10 : null;
  const weightValid = Number(kg) >= 20 && Number(kg) <= 300;

  const log = (e: FormEvent) => {
    e.preventDefault();
    if (!weightValid) return;
    setEntries([...entries, { id: newId(), at: new Date().toISOString(), kg: Number(kg) }]);
    setKg("");
  };
  const saveHeight = (e: FormEvent) => {
    e.preventDefault();
    const cm = Number(heightInput);
    if (cm >= 100 && cm <= 250) {
      setHeight(cm);
      setHeightInput("");
    }
  };
  const remove = (id: string) => setEntries(entries.filter((x) => x.id !== id));

  const newestFirst = [...sorted].reverse();
  const timeline = newestFirst.map((w) => ({ id: w.id, when: `${dateOf(w.at)}, ${timeOf(w.at)}`, text: `${w.kg} kg` }));

  return (
    <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
      <Card>
        <CardHeader title="Log my weight" />
        <div className="flex flex-col gap-gutter-md p-gutter-lg">
          <form onSubmit={log} className="flex flex-col gap-gutter-sm sm:flex-row">
            <label className="flex flex-1 flex-col gap-1 font-label text-label-lg text-on-surface">
              Weight (kg)
              <input type="number" inputMode="decimal" min={20} max={300} step="0.1" value={kg} onChange={(e) => setKg(e.target.value)} placeholder="e.g. 60.5" className={field} />
            </label>
            <button type="submit" disabled={!weightValid} className={`${primary} self-end`}>
              <Icon name="add" className="text-title-md" />
              Save weight
            </button>
          </form>

          <form onSubmit={saveHeight} className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md sm:flex-row">
            <label className="flex flex-1 flex-col gap-1 font-label text-label-lg text-on-surface">
              {height ? `Height is ${height} cm. Change it` : "Your height (cm)"}
              <input type="number" inputMode="decimal" min={100} max={250} value={heightInput} onChange={(e) => setHeightInput(e.target.value)} placeholder="e.g. 165" className={field} />
            </label>
            <button type="submit" disabled={!(Number(heightInput) >= 100 && Number(heightInput) <= 250)} className={`${quiet} self-end`}>
              Save height
            </button>
          </form>
        </div>
      </Card>

      <Card>
        <CardHeader title="Summary" />
        <div className="flex flex-col gap-gutter-sm p-gutter-lg">
          {latest ? (
            <>
              <p className="font-headline text-title-lg text-on-surface">{latest.kg} kg</p>
              <p className="font-body text-body-md text-on-surface-variant">Last logged {dateOf(latest.at)}, {timeOf(latest.at)}.</p>
              {change !== null && (
                <p className="font-body text-body-md text-on-surface">
                  {change === 0 ? "No change since your first entry." : `${change > 0 ? "Up" : "Down"} ${Math.abs(change)} kg since ${dateOf(first.at)}.`}
                </p>
              )}
              {height && <p className="font-body text-body-md text-on-surface">{weightWords(height, latest.kg)}</p>}
              <p className="font-body text-body-sm text-on-surface-variant">This is a rough guide only. Ask your doctor what is right for you.</p>
            </>
          ) : (
            <Empty>Log your weight to see your summary.</Empty>
          )}
        </div>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader title="History" />
        <div className="p-gutter-lg">
          <Timeline items={timeline} empty="No entries yet." />
          {newestFirst.length > 0 && (
            <ul className="mt-gutter-md flex flex-col divide-y divide-outline-variant">
              {newestFirst.map((w) => (
                <li key={w.id} className="flex items-center justify-between gap-gutter-md py-2">
                  <span className="font-body text-body-md text-on-surface">
                    {w.kg} kg · {dateOf(w.at)}
                  </span>
                  <button type="button" aria-label={`Delete entry of ${w.kg} kg`} onClick={() => remove(w.id)} className={iconButton}>
                    <Icon name="delete" className="text-title-md" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
    </div>
  );
}
