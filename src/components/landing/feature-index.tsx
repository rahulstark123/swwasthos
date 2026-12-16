"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { features } from "./landing-data";

const TONES = [
  { bg: "bg-cobalt-700", text: "text-white" },
  { bg: "bg-sand-400", text: "text-cobalt-950" },
  { bg: "bg-cobalt-200", text: "text-cobalt-950" },
  { bg: "bg-cobalt-900", text: "text-white" },
  { bg: "bg-sand-200", text: "text-cobalt-950" },
  { bg: "bg-cobalt-950", text: "text-white" },
];

/**
 * Features as a full-width list in very large type. One row is always lit with its colour:
 * the one under the pointer, or, while scrolling (and on touch screens), the one nearest the middle of the screen.
 */
export function FeatureIndex() {
  const listRef = useRef<HTMLUListElement>(null);
  const [lit, setLit] = useState(0);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const rows = Array.from(list.children);
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.find((item) => item.isIntersecting);
        if (entry) setLit(rows.indexOf(entry.target));
      },
      // A thin line across the middle of the screen: whichever row crosses it lights up.
      { rootMargin: "-50% 0px -50% 0px" },
    );
    rows.forEach((row) => observer.observe(row));
    return () => observer.disconnect();
  }, []);

  return (
    <ul ref={listRef} className="mt-14 border-b border-border sm:mt-20">
      {features.map((feature, index) => {
        const active = index === lit;
        const tone = TONES[index % TONES.length];
        return (
          <li
            key={feature.name}
            onPointerEnter={(event) => event.pointerType === "mouse" && setLit(index)}
            className={cn(
              "relative isolate overflow-hidden border-t border-border transition-colors duration-300",
              active ? tone.text : "text-foreground",
            )}
          >
            {/* The colour rises from the bottom edge of the row. */}
            <span
              aria-hidden="true"
              className={cn(
                "absolute inset-0 -z-10 origin-bottom transition-[scale] duration-500 ease-out motion-reduce:transition-none",
                tone.bg,
                active ? "scale-y-100" : "scale-y-0",
              )}
            />
            <div className="mx-auto grid max-w-7xl gap-x-10 gap-y-4 px-4 py-8 sm:px-6 md:grid-cols-[1.3fr_1fr_auto] md:items-center">
              <h3
                className={cn(
                  "font-display text-[3.25rem] font-light leading-[0.95] tracking-[-0.03em] transition-[translate] duration-500 ease-out motion-reduce:transition-none sm:text-7xl md:text-[3.75rem] lg:text-[5.5rem] xl:text-[7rem]",
                  active && "md:translate-x-4",
                )}
              >
                {feature.name}
              </h3>
              <div>
                <p className="text-xl font-semibold leading-snug tracking-[-0.01em]">{feature.title}</p>
                <p className="mt-2 max-w-md text-pretty text-[0.95rem] leading-relaxed text-current/80">{feature.desc}</p>
              </div>
              <feature.icon
                aria-hidden="true"
                strokeWidth={1.25}
                className={cn("size-14 transition-opacity duration-500 max-md:hidden motion-reduce:transition-none", active ? "opacity-100" : "opacity-35")}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
