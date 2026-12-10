import type { ReactNode } from "react";
import Link from "next/link";
import BrandMark, { BRAND_WORDMARK } from "@/components/brand/brand-mark";

/**
 * Shared shell for public pages (About, Privacy, Terms). No app sidebar: these pages are read by
 * people who are not signed in, so they get the marketing header and footer instead.
 */

export const publicPages = [
  { href: "/about", label: "About us" },
  { href: "/privacy", label: "Privacy policy" },
  { href: "/terms", label: "Terms" },
];

export type TocItem = { id: string; label: string };

export function LegalLayout({
  current,
  eyebrow,
  title,
  intro,
  updated,
  toc,
  children,
}: {
  current: string;
  eyebrow: string;
  title: string;
  intro: ReactNode;
  updated?: string;
  toc: TocItem[];
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-col bg-background text-on-surface">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-on-surface focus:shadow-lg"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-outline-variant bg-surface">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-gutter-md px-gutter-md md:px-page-margin">
          <Link href="/" className="inline-flex items-center gap-gutter-sm rounded-sm">
            <BrandMark size={28} />
            <span className="font-headline text-title-md tracking-tight text-on-surface">{BRAND_WORDMARK}</span>
          </Link>
          <nav aria-label="Site pages" className="flex items-center gap-gutter-md font-label text-label-lg">
            {publicPages.map((p) => (
              <Link
                key={p.href}
                href={p.href}
                aria-current={p.href === current ? "page" : undefined}
                className={`hidden rounded-sm px-1 sm:inline ${p.href === current ? "text-primary underline decoration-2 underline-offset-8" : "text-on-surface-variant hover:text-on-surface"}`}
              >
                {p.label}
              </Link>
            ))}
            <Link href="/login" className="inline-flex h-10 items-center rounded-sm bg-primary px-gutter-md text-on-primary hover:bg-primary-hover">
              Sign in
            </Link>
          </nav>
        </div>
      </header>

      <main id="main" className="flex-1">
        <div className="mx-auto max-w-[1200px] px-gutter-md pb-section pt-gutter-xl md:px-page-margin">
          <div className="max-w-[760px]">
            <p className="font-label text-label-lg uppercase tracking-wider text-emerald">{eyebrow}</p>
            <h1 className="mt-2 font-headline text-headline-lg text-on-surface">{title}</h1>
            <div className="mt-gutter-md font-body text-body-lg text-on-surface-variant">{intro}</div>
            {updated && <p className="mt-gutter-md font-label text-label-md text-on-surface-variant">Last updated: {updated}</p>}
          </div>

          <div className="mt-gutter-xl grid grid-cols-1 gap-gutter-xl lg:grid-cols-[200px_minmax(0,1fr)]">
            <aside aria-label="On this page" className="lg:sticky lg:top-24 lg:self-start">
              <nav className="rounded-md border border-outline-variant bg-surface p-gutter-md">
                <p className="mb-2 font-label text-label-sm uppercase tracking-wider text-on-surface-variant">On this page</p>
                <ol className="flex flex-col gap-1 font-body text-body-sm">
                  {toc.map((t, i) => (
                    <li key={t.id}>
                      <a href={`#${t.id}`} className="flex gap-2 rounded-sm px-2 py-1 text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface">
                        <span className="font-mono text-mono-md text-outline">{i + 1}.</span>
                        {t.label}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            </aside>

            <article className="min-w-0 max-w-[760px]">{children}</article>
          </div>
        </div>
      </main>

      <footer className="border-t border-outline-variant bg-surface px-gutter-md py-gutter-xl md:px-page-margin">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-gutter-md sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-gutter-sm">
            <BrandMark size={24} />
            <span className="font-label text-label-lg text-on-surface">{BRAND_WORDMARK}</span>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-gutter-lg gap-y-2 font-label text-label-lg text-on-surface-variant">
            <Link href="/" className="hover:text-on-surface">Home</Link>
            {publicPages.map((p) => (
              <Link key={p.href} href={p.href} className="hover:text-on-surface">
                {p.label}
              </Link>
            ))}
          </nav>
          <p className="font-body text-body-sm text-on-surface-variant">© 2026 Swwasth OS. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

export function LegalSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 flex flex-col gap-gutter-md border-b border-outline-variant py-gutter-xl first:pt-0 last:border-b-0">
      <h2 className="font-headline text-headline-md text-on-surface">{title}</h2>
      {children}
    </section>
  );
}

/** Body paragraphs and lists share one text style so the long pages stay easy to read. */
export function Prose({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-gutter-md font-body text-body-lg text-on-surface [&_h3]:mt-2 [&_h3]:font-label [&_h3]:text-title-md [&_h3]:text-on-surface [&_li]:marker:text-emerald [&_strong]:font-semibold [&_strong]:text-on-surface [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-6">{children}</div>;
}

/** Highlights a detail the company must fill in before publishing. */
export function ToFill({ children }: { children: ReactNode }) {
  return <mark className="rounded-sm bg-warning-container px-1 text-on-warning-container">[{children}]</mark>;
}

/** Plain-language box shown at the top of the privacy policy and terms. */
export function Summary({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-soft-mint p-gutter-lg">
      <p className="font-label text-label-lg text-on-soft-mint">{title}</p>
      <div className="font-body text-body-md text-on-surface [&_li]:marker:text-emerald [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1.5 [&_ul]:pl-5">{children}</div>
    </aside>
  );
}
