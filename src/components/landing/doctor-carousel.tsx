"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { BellRing, ChevronLeft, ChevronRight, FileSpreadsheet, MapPin, Pause, PenLine, Play, Ticket } from "lucide-react";
import { cn } from "@/lib/cn";

const POINTS = [
  { icon: PenLine, title: "Prescriptions in a few taps", text: "Reusable templates, drug and dose lookup, and instructions in the patient's language." },
  { icon: Ticket, title: "Your queue, live", text: "See who is waiting and who is next, without leaving your consultation." },
  { icon: BellRing, title: "Follow-ups that never slip", text: "Reminders for every follow-up, so your patients come back on time." },
  { icon: MapPin, title: "One view of every location", text: "Work from two branches and still see one schedule and one set of reports." },
  { icon: FileSpreadsheet, title: "Bring your patient list", text: "Import patients from a spreadsheet or CSV file, so you do not start from zero." },
];

const AUTOPLAY_MS = 5000;
const MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** Picture panels alternate brand cobalt and accent sand. */
const PANELS = [
  { panel: "from-cobalt-200 to-cobalt-50 dark:from-cobalt-400/30 dark:to-cobalt-400/5", icon: "text-cobalt-700 dark:text-cobalt-300" },
  { panel: "from-sand-200 to-sand-50 dark:from-sand-400/30 dark:to-sand-400/5", icon: "text-sand-700 dark:text-sand-300" },
];

const roundButton =
  "flex cursor-pointer items-center justify-center rounded-full bg-background text-foreground shadow-md outline-none transition-opacity hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40";

/** True when the visitor asked the system for less motion. False during server rendering. */
function useReducedMotion() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(MOTION_QUERY);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(MOTION_QUERY).matches,
    () => false,
  );
}

/**
 * A centred carousel: the active card is large and bright, the neighbours are smaller and dimmed.
 * It moves by itself until the visitor uses an arrow or the pause button. Reduced motion turns that off.
 */
export function DoctorCarousel() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const reducedMotion = useReducedMotion();
  const autoplay = playing && !reducedMotion;
  const last = POINTS.length - 1;

  useEffect(() => {
    if (!autoplay) return;
    const id = window.setInterval(() => setIndex((current) => (current + 1) % POINTS.length), AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [autoplay]);

  function go(next: number) {
    setPlaying(false);
    setIndex(Math.min(Math.max(next, 0), last));
  }

  return (
    <div role="region" aria-roledescription="carousel" aria-label="For doctors" className="relative mt-14 [--gap:1.5rem] [--w:min(21rem,78vw)]">
      <div className="overflow-hidden py-6" aria-live={autoplay ? "off" : "polite"}>
        <ul
          className="relative left-1/2 flex w-max gap-[var(--gap)] transition-transform duration-500 ease-out motion-reduce:transition-none"
          style={{ transform: `translateX(calc(var(--w) / -2 - ${index} * (var(--w) + var(--gap))))` }}
        >
          {POINTS.map((point, i) => {
            const tint = PANELS[i % PANELS.length];
            const active = i === index;
            return (
              <li
                key={point.title}
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${POINTS.length}`}
                aria-hidden={!active}
                inert={!active}
                className={cn("w-[var(--w)] shrink-0 transition-all duration-500 motion-reduce:transition-none", active ? "scale-100 opacity-100" : "scale-90 opacity-50")}
              >
                <article
                  className={cn(
                    "flex h-full min-h-[26rem] flex-col rounded-3xl bg-card p-5 transition-shadow duration-500",
                    active ? "shadow-2xl shadow-black/15" : "shadow-sm",
                  )}
                >
                  <div className={cn("relative flex h-48 items-center justify-center overflow-hidden rounded-2xl bg-linear-to-br", tint.panel)}>
                    <span className="absolute left-4 top-3 font-mono text-xs tabular-nums text-foreground/60">
                      {String(i + 1).padStart(2, "0")} / {String(POINTS.length).padStart(2, "0")}
                    </span>
                    <point.icon className={cn("size-20", tint.icon)} strokeWidth={1.25} aria-hidden="true" />
                  </div>
                  <h3 className="mt-6 text-xl font-semibold tracking-[-0.01em] text-foreground">{point.title}</h3>
                  <p className="mt-2 text-[0.95rem] leading-relaxed text-muted-foreground">{point.text}</p>
                </article>
              </li>
            );
          })}
        </ul>
      </div>

      <button
        type="button"
        onClick={() => go(index - 1)}
        disabled={index === 0}
        aria-label="Previous benefit"
        className={cn(roundButton, "absolute left-3 top-1/2 z-10 size-12 -translate-y-1/2 lg:left-[max(1rem,calc(50%-34rem))]")}
      >
        <ChevronLeft className="size-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => go(index + 1)}
        disabled={index === last}
        aria-label="Next benefit"
        className={cn(roundButton, "absolute right-3 top-1/2 z-10 size-12 -translate-y-1/2 lg:right-[max(1rem,calc(50%-34rem))]")}
      >
        <ChevronRight className="size-5" aria-hidden="true" />
      </button>

      {!reducedMotion && (
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => setPlaying((current) => !current)}
            aria-label={autoplay ? "Pause automatic sliding" : "Start automatic sliding"}
            className={cn(roundButton, "size-11")}
          >
            {autoplay ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
          </button>
        </div>
      )}
    </div>
  );
}
