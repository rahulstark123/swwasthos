import type { ReactNode } from "react";

/** Top banner for inner public pages (About, Privacy, Terms). Runs underneath the floating header. */
export function PageHero({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <section className="relative isolate overflow-hidden border-b border-border">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-b from-cobalt-50 via-background to-background dark:from-cobalt-950/50"
      />
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-5 px-4 pb-16 pt-36 sm:px-6 md:pb-24 md:pt-44">
        <p className="inline-flex items-center rounded-full border border-border bg-background/60 px-3 py-1 text-[0.8125rem] font-medium text-muted-foreground backdrop-blur">
          {eyebrow}
        </p>
        <h1 className="max-w-4xl text-balance font-display text-4xl font-light leading-tight tracking-[-0.01em] text-foreground sm:text-6xl sm:leading-[1.05]">
          {title}
        </h1>
        {children && <div className="max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">{children}</div>}
      </div>
    </section>
  );
}
