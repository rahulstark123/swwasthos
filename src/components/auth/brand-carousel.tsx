"use client";

import { useEffect, useState } from "react";

export type BrandSlide = { readonly headline: string; readonly points: readonly string[] };

/**
 * Rotating highlights for the sign-in brand panel. Moves every few seconds, pauses while the pointer
 * or keyboard focus is on it, and stays still for people who ask their device to reduce motion.
 */
export default function BrandCarousel({ slides, intervalMs = 6000 }: { slides: readonly BrandSlide[]; intervalMs?: number }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || slides.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % slides.length), intervalMs);
    return () => window.clearInterval(timer);
  }, [paused, slides.length, intervalMs]);

  const slide = slides[index] ?? slides[0];

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Highlights"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="flex w-full max-w-md flex-col gap-gutter-xl"
    >
      <div key={index} aria-live={paused ? "polite" : "off"} className="brand-slide flex flex-col gap-gutter-lg">
        <p className="font-display text-headline-lg text-balance text-on-primary">{slide.headline}</p>
        <ul className="flex flex-col gap-gutter-md font-body text-body-md text-soft-mint">
          {slide.points.map((p) => (
            <li key={p} className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-title-md text-soft-mint" aria-hidden="true">
                check_circle
              </span>
              {p}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-center gap-2">
        {slides.map((s, i) => (
          <button
            key={s.headline}
            type="button"
            onClick={() => setIndex(i)}
            aria-label={`Show highlight ${i + 1} of ${slides.length}`}
            aria-current={i === index ? "true" : undefined}
            className={`h-1.5 rounded-full transition-all duration-500 ${i === index ? "w-8 bg-soft-mint" : "w-3 bg-on-primary/30 hover:bg-on-primary/60"}`}
          />
        ))}
      </div>
    </section>
  );
}
