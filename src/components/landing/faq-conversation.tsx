"use client";

import { useState, type CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import BrandMark from "@/components/brand/brand-mark";
import { DEMO_HREF } from "@/components/site/site-links";
import { cn } from "@/lib/cn";
import { faqs } from "./landing-data";

/**
 * The FAQ as a short conversation: the visitor picks a question on the left, it is "sent", and we type a reply.
 * Every answer stays in the page (stacked in one grid cell), so the height never jumps and search engines can read all of them.
 * On small screens each answer opens right under its question instead.
 */
export function FaqConversation() {
  const [active, setActive] = useState(0);

  return (
    <div className="lg:grid lg:grid-cols-[1fr_1.1fr] lg:gap-x-20">
      {faqs.map((faq, index) => {
        const open = index === active;
        const answerId = `faq-answer-${index}`;
        return (
          <div key={faq.q} className="border-b border-border lg:contents">
            <h3 className="lg:col-start-1">
              <button
                type="button"
                aria-expanded={open}
                aria-controls={answerId}
                onClick={() => setActive(index)}
                className={cn(
                  "flex w-full cursor-pointer items-center rounded-md py-4 text-left font-display text-2xl leading-snug outline-none transition-colors duration-300 focus-visible:ring-[3px] focus-visible:ring-ring/50 xl:text-[1.75rem]",
                  open ? "text-brand" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-px shrink-0 bg-current transition-[width,margin] duration-500 ease-out motion-reduce:transition-none",
                    open ? "mr-4 w-8" : "mr-0 w-0",
                  )}
                />
                {faq.q}
              </button>
            </h3>

            <div
              id={answerId}
              role="region"
              aria-label={faq.q}
              inert={!open}
              data-open={open}
              style={{ "--rows": faqs.length + 1 } as CSSProperties}
              className={cn(
                "faq-reply grid transition-[grid-template-rows] duration-500 motion-reduce:transition-none lg:col-start-2 lg:row-[1/span_var(--rows)] lg:grid-rows-[1fr] lg:self-center lg:transition-none",
                open ? "grid-rows-[1fr]" : "grid-rows-[0fr] lg:invisible",
              )}
            >
              <div className="min-h-0 overflow-hidden lg:overflow-visible">
                <p
                  aria-hidden="true"
                  className="faq-sent ml-auto hidden w-fit max-w-[85%] rounded-3xl rounded-br-md bg-brand px-6 py-4 text-lg font-medium text-brand-foreground lg:block"
                >
                  {faq.q}
                </p>

                <div className="flex items-end gap-3 pb-6 pt-1 lg:pb-0 lg:pt-5">
                  <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-cobalt-950">
                    <BrandMark size={24} className="invert" />
                  </span>
                  <div className="grid flex-1 items-end">
                    <span
                      aria-hidden="true"
                      className="faq-typing col-start-1 row-start-1 flex w-fit gap-1.5 rounded-3xl rounded-bl-md bg-card px-5 py-5 shadow-sm"
                    >
                      {[0, 1, 2].map((dot) => (
                        <span key={dot} className="size-2 animate-bounce rounded-full bg-brand" style={{ animationDelay: `${dot * 0.12}s` }} />
                      ))}
                    </span>
                    <p className="faq-answer col-start-1 row-start-1 text-pretty rounded-3xl rounded-bl-md bg-card p-5 text-base leading-relaxed text-foreground shadow-sm lg:p-8 lg:font-display lg:text-[1.6rem] lg:leading-[1.4]">
                      {faq.a}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}

      <Link
        href={DEMO_HREF}
        className="group mt-6 inline-flex min-h-11 w-fit items-center gap-2 rounded-md font-medium text-foreground underline decoration-brand decoration-2 underline-offset-8 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 lg:col-start-1"
      >
        Ask something else
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
      </Link>
    </div>
  );
}
