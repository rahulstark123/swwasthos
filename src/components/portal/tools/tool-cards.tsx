"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/app/ui";
import { TOOLS, type ToolId } from "./definitions";
import { MOODS, WALK_GOAL, WATER_GOAL } from "./tool-panels";
import { todayKey, useStored } from "./store";

/* One small summary per tool, read from the same saved data as the detail page. */

function WaterSummary() {
  const [water] = useStored<Record<string, string[]>>("tools.water", {});
  return <>{(water[todayKey()] ?? []).length} of {WATER_GOAL} glasses today</>;
}

function WalkingSummary() {
  const [walks] = useStored<Record<string, { minutes: number }[]>>("tools.walking", {});
  const total = (walks[todayKey()] ?? []).reduce((sum, w) => sum + w.minutes, 0);
  return <>{total} of {WALK_GOAL} minutes today</>;
}

function MedicinesSummary() {
  const [medicines] = useStored<{ id: string }[]>("tools.medicines", []);
  const [taken] = useStored<Record<string, { id: string }[]>>("tools.taken", {});
  const todays = taken[todayKey()] ?? [];
  if (medicines.length === 0) return <>No medicines added yet</>;
  const done = medicines.filter((m) => todays.some((t) => t.id === m.id)).length;
  return <>{done} of {medicines.length} taken today</>;
}

function FeelingSummary() {
  const [moods] = useStored<Record<string, string>>("tools.moods", {});
  const mood = MOODS.find((m) => m.id === moods[todayKey()]);
  return <>{mood ? `Today: ${mood.label}` : "Not picked yet today"}</>;
}

function QuestionsSummary() {
  const [questions] = useStored<{ askedAt: string | null }[]>("tools.questions", []);
  const open = questions.filter((q) => !q.askedAt).length;
  return <>{open === 0 ? "No open questions" : `${open} open ${open === 1 ? "question" : "questions"}`}</>;
}

function WeightSummary() {
  const [entries] = useStored<{ at: string; kg: number }[]>("tools.weight", []);
  const latest = entries.reduce<{ at: string; kg: number } | undefined>((acc, w) => (!acc || w.at > acc.at ? w : acc), undefined);
  return <>{latest ? `Last weight: ${latest.kg} kg` : "No weight logged yet"}</>;
}

function Summary({ id }: { id: ToolId }): ReactNode {
  switch (id) {
    case "water":
      return <WaterSummary />;
    case "walking":
      return <WalkingSummary />;
    case "medicines":
      return <MedicinesSummary />;
    case "feeling":
      return <FeelingSummary />;
    case "questions":
      return <QuestionsSummary />;
    case "weight":
      return <WeightSummary />;
  }
}

export default function ToolCards() {
  return (
    <ul className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3">
      {TOOLS.map((tool) => (
        <li key={tool.id}>
          <Link
            href={`/portal/tools/${tool.id}`}
            className="card-shadow group flex h-full flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface p-gutter-lg transition-colors hover:border-emerald"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-sm bg-soft-mint text-on-soft-mint">
                <Icon name={tool.icon} className="text-title-md" />
              </span>
              <Icon name="chevron_right" className="text-title-md text-on-surface-variant transition-transform group-hover:translate-x-0.5" />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-md text-on-surface">{tool.title}</h2>
              <p className="font-body text-body-sm text-on-surface-variant">{tool.description}</p>
            </div>
            <p className="mt-auto font-label text-label-lg text-primary">
              <Summary id={tool.id} />
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
