import { cacheLife } from "next/cache";
import Link from "next/link";
import { BRAND_SHORT_NAME } from "@/components/brand/brand-mark";
import { cn } from "@/lib/cn";
import { PARENT_NAME, PARENT_URL } from "@/lib/site";
import { DEMO_HREF, ENQUIRY_EMAIL, LOGIN_LINKS, NAV_LINKS, SUPPORT_EMAIL } from "./site-links";
import { SiteLogo } from "./site-logo";

const linkBase =
  "relative inline-block rounded-sm py-1.5 decoration-sand-400 decoration-2 underline-offset-4 outline-none transition-colors hover:text-white hover:underline focus-visible:ring-[3px] focus-visible:ring-white/70";
const linkClass = cn(linkBase, "text-white/80");

const COLUMNS = [
  { title: "Product", links: NAV_LINKS.filter((link) => link.href.startsWith("/#")) },
  {
    title: "Get started",
    links: [
      { href: "/signup", label: "Create an account" },
      ...LOGIN_LINKS.map((link) => ({ href: link.href, label: `${link.label} login` })),
      { href: DEMO_HREF, label: "Book a demo" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: PARENT_URL, label: PARENT_NAME },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];

/** Deep cobalt in both light and dark mode, ending in the product name at full width. */
export async function SiteFooter() {
  "use cache";
  cacheLife("days");
  // Cached so the year is fixed at build time and refreshed daily, keeping the page static.
  const year = new Date().getFullYear();

  return (
    <footer className="dark overflow-hidden bg-cobalt-950 text-white">
      <div className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 sm:pt-24">
        <div className="grid gap-16 lg:grid-cols-[1fr_1.25fr] lg:gap-20">
          <div>
            <SiteLogo />
            <p className="mt-8 max-w-md text-pretty font-display text-2xl font-light leading-snug sm:text-[1.75rem]">
              Clinic and hospital software that keeps the day simple, for your team and your patients.
            </p>
            <div className="mt-8 flex flex-col items-start text-lg">
              {[ENQUIRY_EMAIL, SUPPORT_EMAIL].map((email) => (
                <a key={email} href={`mailto:${email}`} className={cn(linkBase, "text-sand-200")}>
                  {email}
                </a>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3">
            {COLUMNS.map((column) => (
              <nav key={column.title} aria-label={column.title}>
                <h2 className="text-sm text-white/65">{column.title}</h2>
                <ul className="mt-3">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      {link.href.startsWith("http") ? (
                        <a href={link.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
                          {link.label}
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ) : (
                        <Link href={link.href} className={linkClass}>
                          {link.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mt-20 flex flex-col gap-x-8 gap-y-2 border-t border-white/15 pt-6 text-sm text-white/70 md:flex-row md:items-center md:justify-between">
          <p>
            © {year} {BRAND_SHORT_NAME} by {PARENT_NAME}. All rights reserved.
          </p>
          <p>An initiative by {PARENT_NAME}.</p>
        </div>
      </div>

      {/* The name at full width, its feet just below the page edge. Sized in vw so it always spans the screen. */}
      <p
        aria-hidden="true"
        className="pointer-events-none mt-10 h-[0.68em] select-none whitespace-nowrap text-center font-display text-[32vw] font-light leading-[0.9] tracking-[-0.03em] text-white"
      >
        {BRAND_SHORT_NAME}
      </p>
    </footer>
  );
}
