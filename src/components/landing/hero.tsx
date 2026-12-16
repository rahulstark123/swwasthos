"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { DEMO_HREF, DEMO_LABEL } from "@/components/site/site-links";
import { brandButton, buttonArrow, outlineButton } from "@/components/site/styles";
import { cn } from "@/lib/cn";
import { HeroSpotlight } from "./hero-spotlight";
import { features } from "./landing-data";
import { SampleScreen, type ScreenId } from "./sample-screens";
import { TypewriterWord } from "./typewriter-word";

/** The words the headline types, each with the sample screen that comes to the front while it shows. */
const WORDS: { text: string; screen: ScreenId }[] = [
  { text: "queue.", screen: "queue" },
  { text: "prescriptions.", screen: "prescription" },
  { text: "bookings.", screen: "bookings" },
  { text: "billing.", screen: "bill" },
];
const TEXTS = WORDS.map((word) => word.text);

const CARDS: { id: ScreenId; frame: string }[] = [
  { id: "queue", frame: "bg-cobalt-700" },
  { id: "prescription", frame: "bg-sand-400" },
  { id: "bookings", frame: "bg-cobalt-200" },
  { id: "bill", frame: "bg-cobalt-900" },
];

/** Where a card sits by its place in the deck: 0 is the front, the last one waits on the left. */
const PLACES = [
  "z-40 -rotate-2",
  "z-30 translate-x-[16%] -translate-y-[3%] rotate-[5deg] scale-[0.96]",
  "z-20 translate-x-[30%] -translate-y-[3%] rotate-[12deg] scale-[0.9]",
  "z-10 -translate-x-[18%] translate-y-[1%] -rotate-[10deg] scale-[0.93]",
];

/** A hand of sample app screens. The one that matches the headline's word comes to the front. */
function HeroDeck({ active }: { active: ScreenId }) {
  const front = Math.max(0, CARDS.findIndex((card) => card.id === active));
  return (
    <div className="flex flex-col items-center">
      <div aria-hidden="true" className="relative h-[25rem] w-[16.5rem] sm:h-[28rem] sm:w-[19rem] xl:h-[30rem] xl:w-[21rem]">
        {CARDS.map((card, index) => (
          <div
            key={card.id}
            className={cn(
              "absolute inset-0 rounded-[2rem] p-2.5 shadow-2xl shadow-cobalt-950/25 transition-[translate,rotate,scale] duration-700 ease-[cubic-bezier(0.3,1.2,0.4,1)] motion-reduce:transition-none",
              card.frame,
              PLACES[(index - front + CARDS.length) % CARDS.length],
            )}
          >
            <SampleScreen id={card.id} className="h-full rounded-[1.4rem]" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Slow strip of what the product does. It repeats the Features section, so it is hidden from screen readers. */
function FeatureMarquee() {
  return (
    <div
      aria-hidden="true"
      className="relative border-y border-border bg-background/70 py-5 backdrop-blur [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]"
    >
      {/* Two identical halves, each repeating the list twice, so it fills wide screens and loops without a jump. */}
      <div className="animate-marquee flex w-max">
        {[0, 1].map((half) => (
          <ul key={half} className="flex shrink-0 items-center gap-12 pr-12">
            {[...features, ...features].map((feature, index) => (
              <li key={`${feature.name}-${index}`} className="flex items-center gap-3 whitespace-nowrap text-sm font-medium text-muted-foreground">
                <feature.icon className="size-5 text-brand" />
                {feature.title}
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

export function Hero() {
  const [wordIndex, setWordIndex] = useState(0);

  return (
    <section id="top" className="relative isolate overflow-hidden">
      <div aria-hidden="true" className="hero-aurora pointer-events-none absolute inset-0 -z-10" />
      <div aria-hidden="true" className="bg-grid pointer-events-none absolute inset-0 -z-10 opacity-60" />
      <HeroSpotlight />

      <div className="mx-auto grid max-w-7xl gap-16 px-4 pb-14 pt-36 sm:px-6 lg:grid-cols-[1.25fr_1fr] lg:items-center lg:gap-10 lg:pt-32">
        <div>
          <h1 className="font-display text-[2.75rem] font-normal leading-[1.05] tracking-[-0.025em] text-foreground sm:text-7xl lg:text-[3.75rem] xl:text-[5.25rem]">
            <span className="sr-only">Run your clinic’s queue, prescriptions, bookings and billing.</span>
            {/* Each line is a block, so the typed word always sits on its own line and nothing jumps while typing. */}
            <span aria-hidden="true" className="block">
              Run your clinic’s
            </span>
            <span aria-hidden="true" className="block min-h-[1.05em] text-brand">
              <TypewriterWord words={TEXTS} onWordChange={setWordIndex} />
            </span>
          </h1>
          <p className="mt-7 max-w-xl text-pretty text-lg leading-relaxed text-muted-foreground sm:text-xl">
            One simple, secure app for doctors, clinics, polyclinics and hospitals. Your team runs the day from it, and patients get a portal of their own.
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link href="/signup" className={cn(brandButton, "h-14 px-8 text-base shadow-xl shadow-cobalt-950/20")}>
              Start free trial
              <ArrowRight aria-hidden="true" className={buttonArrow} />
            </Link>
            <Link href={DEMO_HREF} className={cn(outlineButton, "h-14 px-8 text-base")}>
              {DEMO_LABEL}
            </Link>
          </div>
          <p className="mt-5 text-sm text-muted-foreground">7 days with every feature unlocked. After that, you can stay on the Free plan.</p>
        </div>

        <HeroDeck active={WORDS[wordIndex].screen} />
      </div>

      <FeatureMarquee />
    </section>
  );
}
