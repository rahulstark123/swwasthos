"use client";

import { useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/site/reveal";
import { buttonArrow, eyebrow, sectionTitle } from "@/components/site/styles";
import { cn } from "@/lib/cn";
import { specialties } from "./landing-data";
import { SampleScreen } from "./sample-screens";

const ON_DARK = { text: "text-white", button: "bg-white text-cobalt-900 hover:bg-cobalt-50" };
const ON_LIGHT = { text: "text-cobalt-950", button: "bg-cobalt-950 text-white hover:bg-cobalt-900" };

/** One palette colour per specialty, ordered so that neighbours always contrast. Same in light and dark mode. */
const TONES = [
  { bg: "bg-cobalt-700", ...ON_DARK },
  { bg: "bg-sand-400", ...ON_LIGHT },
  { bg: "bg-cobalt-900", ...ON_DARK },
  { bg: "bg-cobalt-200", ...ON_LIGHT },
];

/**
 * Specialties as a row of coloured panels: one is open, the others fold into strips with vertical titles.
 * On small screens the same panels stack and open downwards.
 */
export function SpecialtyExplorer() {
  const [activeId, setActiveId] = useState<string>(specialties[0].id);

  return (
    <section id="specialties" className="py-28 sm:py-36">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal className="max-w-3xl">
          <p className={eyebrow}>By specialty</p>
          <h2 className={sectionTitle}>Pick your practice to see how it works for you.</h2>
        </Reveal>

        {/* --strip is the folded width. Content is sized from the container, so text does not re-wrap while a panel opens. */}
        <div className="mt-12 [--strip:4rem] [container-type:inline-size] xl:[--strip:5rem]">
          <div className="flex flex-col overflow-hidden rounded-3xl lg:h-[38rem] lg:flex-row">
            {specialties.map((specialty, index) => {
              const open = specialty.id === activeId;
              const tone = TONES[index % TONES.length];
              const panelId = `specialty-${specialty.id}`;

              return (
                <div
                  key={specialty.id}
                  className={cn(
                    "flex min-w-0 flex-col overflow-hidden transition-[flex-grow] duration-700 ease-in-out motion-reduce:transition-none lg:basis-[var(--strip)] lg:flex-row",
                    open ? "lg:grow" : "lg:grow-0",
                    tone.bg,
                    tone.text,
                  )}
                >
                  <h3 className="shrink-0 lg:h-full lg:w-[var(--strip)]">
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={panelId}
                      onClick={() => setActiveId(specialty.id)}
                      className="flex w-full cursor-pointer items-center gap-4 px-5 py-5 text-left outline-none transition-colors hover:bg-current/10 focus-visible:ring-[3px] focus-visible:ring-current/70 focus-visible:ring-inset lg:h-full lg:flex-col lg:px-0 lg:py-7"
                    >
                      <specialty.icon className="size-5 shrink-0" aria-hidden="true" />
                      <span className="flex-1 font-display text-2xl leading-none lg:rotate-180 lg:whitespace-nowrap lg:text-right lg:[writing-mode:vertical-rl]">
                        {specialty.label}
                      </span>
                      <Plus
                        aria-hidden="true"
                        className={cn("size-5 shrink-0 transition-[opacity,rotate] duration-500 motion-reduce:transition-none", open && "rotate-90 opacity-0")}
                      />
                    </button>
                  </h3>

                  <div
                    id={panelId}
                    role="region"
                    aria-label={specialty.label}
                    inert={!open}
                    className={cn(
                      "grid transition-[grid-template-rows,opacity] duration-500 motion-reduce:transition-none lg:h-full lg:shrink-0 lg:grid-rows-[1fr]",
                      open ? "grid-rows-[1fr] opacity-100 lg:delay-200" : "grid-rows-[0fr] opacity-0",
                    )}
                  >
                    <div className="min-h-0 overflow-hidden lg:w-[calc(100cqw-4*var(--strip))]">
                      <div className="grid gap-10 pl-5 pt-3 lg:h-full lg:grid-cols-[1fr_16rem] lg:gap-8 lg:pl-6 lg:pt-8 xl:grid-cols-[1fr_20rem] xl:gap-12 xl:pl-8">
                        <div className="flex flex-col pr-5 lg:pb-8 lg:pr-0">
                          <p className="text-pretty font-display text-[1.75rem] font-light leading-[1.2] tracking-[-0.01em] xl:text-[2.75rem] xl:leading-[1.1]">
                            {specialty.title}
                          </p>
                          <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-current/85 xl:text-lg">{specialty.desc}</p>

                          <ul className="mt-7 max-w-xl">
                            {specialty.tags.map((tag) => (
                              <li key={tag} className="border-t border-current/25 py-2.5 text-sm font-medium">
                                {tag}
                              </li>
                            ))}
                          </ul>

                          <div className="mt-6 lg:mt-auto lg:pt-6">
                            <Link
                              href="/signup"
                              className={cn(
                                "group inline-flex min-h-12 items-center gap-2 rounded-full px-6 text-sm font-semibold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-current/70",
                                tone.button,
                              )}
                            >
                              Start free trial
                              <ArrowRight className={buttonArrow} aria-hidden="true" />
                            </Link>
                          </div>
                        </div>

                        {/* The screen runs off the bottom-right corner, so it reads as part of the panel and not as a card in it. */}
                        <div className="flex flex-col justify-end">
                          <p className="mb-3 font-mono text-[0.7rem] uppercase tracking-widest text-current/80">Sample screen</p>
                          <SampleScreen id={specialty.id} className="h-[23rem] rounded-tl-2xl lg:h-[28rem]" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
