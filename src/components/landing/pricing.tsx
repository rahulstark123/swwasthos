"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import Link from "next/link";
import PlanComparison from "@/components/plans/plan-comparison";
import { Reveal } from "@/components/site/reveal";
import { DEMO_HREF } from "@/components/site/site-links";
import { brandButton, eyebrow, focusRing, outlineButton, sectionTitle, whiteButton } from "@/components/site/styles";
import { cn } from "@/lib/cn";
import { plans } from "./landing-data";

/** Plans from src/lib/plans.ts. The recommended plan is the one cobalt card; the others stay neutral. */
export function Pricing() {
  const [annual, setAnnual] = useState(false);

  return (
    <section id="pricing" className="py-28 sm:py-36">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end lg:gap-16">
          <div className="max-w-3xl">
            <p className={eyebrow}>Pricing</p>
            <h2 className={sectionTitle}>Simple pricing. No surprises.</h2>
            <p className="mt-5 text-pretty text-lg leading-relaxed text-muted-foreground">
              Every plan includes unlimited doctors. Plans are sized by active patients: people registered or seen in the last 12 months.
            </p>
          </div>
          <div className="flex flex-col items-start gap-3 lg:items-end">
            <div role="group" aria-label="Billing period" className="inline-flex rounded-full border border-border bg-card p-1">
              {[
                { label: "Monthly", value: false },
                { label: "Annual", value: true },
              ].map((option) => (
                <button
                  key={option.label}
                  type="button"
                  aria-pressed={annual === option.value}
                  onClick={() => setAnnual(option.value)}
                  className={cn(
                    "min-h-11 cursor-pointer rounded-full px-5 text-sm font-medium transition-colors",
                    focusRing,
                    annual === option.value ? "bg-brand text-brand-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">Annual billing: proposed offer of about 20% off, subject to final commercial terms.</p>
          </div>
        </Reveal>

        <ul className="mt-14 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => (
            <li
              key={plan.key}
              className={cn(
                "flex flex-col rounded-3xl p-7",
                plan.featured ? "bg-cobalt-700 text-white shadow-2xl shadow-cobalt-950/25" : "border border-border bg-card text-foreground",
              )}
            >
              <div className="flex min-h-7 items-center justify-between gap-3">
                <h3 className="text-lg font-semibold">{plan.name}</h3>
                {plan.featured && <span className="rounded-full bg-sand-400 px-3 py-1 text-xs font-semibold text-cobalt-950">Recommended</span>}
              </div>
              <p className={cn("mt-2 min-h-12 text-sm leading-relaxed", plan.featured ? "text-white/80" : "text-muted-foreground")}>{plan.tagline}</p>
              <p className="mt-6 flex items-baseline gap-2">
                <span className="font-display text-6xl font-light leading-none tracking-[-0.03em]">{annual ? plan.annual : plan.monthly}</span>
                <span className={cn("text-sm", plan.featured ? "text-white/80" : "text-muted-foreground")}>a month</span>
              </p>
              <ul className="mb-8 mt-7">
                {plan.features.map((feature) => (
                  <li key={feature} className={cn("flex gap-3 border-t py-2.5 text-sm leading-snug", plan.featured ? "border-white/20" : "border-border")}>
                    <Check aria-hidden="true" className={cn("mt-0.5 size-4 shrink-0", plan.featured ? "text-sand-300" : "text-brand")} />
                    {feature}
                  </li>
                ))}
              </ul>
              <Link
                href={plan.href ?? DEMO_HREF}
                className={cn(plan.featured ? whiteButton : plan.href ? brandButton : outlineButton, "mt-auto h-12 px-5 text-sm")}
              >
                {plan.cta}
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-10">
          <PlanComparison />
        </div>

        <p className="mt-8 text-muted-foreground">
          Hospital group, or more than 50,000 active patients?{" "}
          <Link href={DEMO_HREF} className={cn("rounded-sm font-medium text-foreground underline decoration-brand decoration-2 underline-offset-4", focusRing)}>
            Talk to us about a custom plan
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
