import type { ReactNode } from "react";
import { PageHero } from "@/components/site/page-hero";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { focusRing } from "@/components/site/styles";
import { cn } from "@/lib/cn";

/**
 * Shared layout for the long public pages (About, Privacy, Terms). They are read by people who are not
 * signed in, so they get the same header and footer as the landing page.
 */

export type TocItem = { id: string; label: string };

export function LegalLayout({
  eyebrow,
  title,
  intro,
  updated,
  toc,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: ReactNode;
  updated?: string;
  toc: TocItem[];
  children: ReactNode;
}) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <PageHero eyebrow={eyebrow} title={title}>
          {intro}
          {updated && <p className="mt-6 font-mono text-xs uppercase tracking-widest">Last updated: {updated}</p>}
        </PageHero>

        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-20">
          <nav aria-label="On this page" className="lg:sticky lg:top-28 lg:self-start">
            <p className="font-mono text-xs uppercase tracking-widest text-brand">On this page</p>
            <ol className="mt-4 border-b border-border">
              {toc.map((item) => (
                <li key={item.id} className="border-t border-border">
                  <a href={`#${item.id}`} className={cn("block rounded-sm py-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground", focusRing)}>
                    {item.label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <article className="min-w-0 max-w-3xl">{children}</article>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

export function LegalSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-28 flex-col gap-5 border-b border-border py-12 first:pt-0 last:border-b-0 last:pb-0">
      <h2 className="font-display text-3xl font-light leading-tight tracking-[-0.01em] text-foreground sm:text-4xl">{title}</h2>
      {children}
    </section>
  );
}

/** Body paragraphs and lists share one text style so the long pages stay easy to read. */
export function Prose({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 text-[1.0625rem] leading-[1.75] text-muted-foreground [&_h3]:mt-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-foreground [&_li]:marker:text-brand [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-6">
      {children}
    </div>
  );
}

/** Highlights a detail the company must fill in before publishing. */
export function ToFill({ children }: { children: ReactNode }) {
  return <mark className="rounded-sm bg-warning-container px-1 text-on-warning-container">[{children}]</mark>;
}

/** Plain-language box shown at the top of the privacy policy and terms. Sand in light and dark mode. */
export function Summary({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="rounded-3xl bg-sand-200 p-7 text-cobalt-950 sm:p-9">
      <p className="font-mono text-xs uppercase tracking-widest">{title}</p>
      <div className="mt-5 leading-relaxed [&_li]:marker:text-cobalt-700 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-5">{children}</div>
    </aside>
  );
}
