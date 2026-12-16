"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/cn";
import { LoginMenu } from "./login-menu";
import { DEMO_HREF, DEMO_LABEL, LOGIN_LINKS, NAV_LINKS } from "./site-links";
import { SiteLogo } from "./site-logo";
import { brandButton, focusRing } from "./styles";

const SECTION_IDS = NAV_LINKS.filter((link) => link.href.startsWith("/#")).map((link) => link.href.slice(2));

const barLinkClass = cn(
  "relative flex min-h-10 items-center whitespace-nowrap rounded-full px-3 text-[0.9rem] font-medium text-foreground/75 transition-colors hover:text-foreground xl:px-4",
  focusRing,
);

/** The home page section crossing the middle of the screen, or null on other pages and between sections. */
function useCurrentSection(pathname: string) {
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    if (pathname !== "/") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setCurrent(entry.target.id);
          else setCurrent((previous) => (previous === entry.target.id ? null : previous));
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    SECTION_IDS.forEach((id) => {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    });
    return () => {
      observer.disconnect();
      setCurrent(null);
    };
  }, [pathname]);

  return current;
}

/** Floating header for every public page: clear at the top, a frosted pill once the page scrolls, full-screen menu on phones. */
export function SiteHeader() {
  const pathname = usePathname();
  const currentSection = useCurrentSection(pathname);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  /** Position of the soft highlight that slides between links under the pointer. */
  const [highlight, setHighlight] = useState<{ left: number; width: number } | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    const frame = requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // While the full-screen menu is open: no page scroll, no focus behind it, Escape closes it.
  useEffect(() => {
    if (!menuOpen) return;
    const behind = [document.getElementById("main"), document.querySelector("footer")];
    const wide = window.matchMedia("(min-width: 64rem)");
    const close = () => setMenuOpen(false);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      close();
      menuButtonRef.current?.focus();
    };
    document.body.style.overflow = "hidden";
    behind.forEach((node) => node?.setAttribute("inert", ""));
    document.addEventListener("keydown", onKeyDown);
    wide.addEventListener("change", close);
    return () => {
      document.body.style.overflow = "";
      behind.forEach((node) => node?.removeAttribute("inert"));
      document.removeEventListener("keydown", onKeyDown);
      wide.removeEventListener("change", close);
    };
  }, [menuOpen]);

  /** Measured against the bar, which is the highlight's positioned parent. */
  function moveHighlight(event: PointerEvent<HTMLLIElement>) {
    const bar = event.currentTarget.closest("nav");
    if (!bar) return;
    const item = event.currentTarget.getBoundingClientRect();
    setHighlight({ left: item.left - bar.getBoundingClientRect().left - bar.clientLeft, width: item.width });
  }

  const isCurrent = (href: string) => (href.startsWith("/#") ? currentSection === href.slice(2) : pathname === href);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-brand focus:px-5 focus:py-3 focus:font-medium focus:text-brand-foreground"
      >
        Skip to content
      </a>

      {/* The negative margin lets each page's first section run underneath, so its colour reaches the top edge.
          The open mobile menu is always dark, so the header takes the dark theme with it. */}
      <header className={cn("sticky top-0 z-50 -mb-20 h-20 px-3 sm:px-4", menuOpen && "dark")}>
        <nav
          aria-label="Main"
          className={cn(
            "relative z-10 mx-auto flex h-16 translate-y-2 items-center justify-between gap-4 rounded-full border pl-4 pr-2.5 transition-[max-width,background-color,border-color,box-shadow] duration-500 ease-out motion-reduce:transition-none",
            scrolled && !menuOpen
              ? "max-w-5xl border-border bg-background/85 shadow-lg shadow-cobalt-950/10 backdrop-blur-xl"
              : "max-w-7xl border-transparent",
          )}
        >
          <Link
            href="/"
            aria-label="Health by Rasim Labs, home"
            onClick={() => {
              setMenuOpen(false);
              // Already on the landing page: go back to the top.
              if (pathname === "/") window.scrollTo({ top: 0 });
            }}
            className={cn("shrink-0 rounded-md", focusRing)}
          >
            <SiteLogo />
          </Link>

          {/* Mounted only while a link is hovered, so it appears in place and then slides from link to link. */}
          {highlight && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-1/2 -z-10 h-10 rounded-full bg-foreground/[0.07] transition-[translate,width] duration-300 ease-out motion-reduce:transition-none"
              style={{ width: highlight.width, translate: `${highlight.left}px -50%` }}
            />
          )}

          <ul className="hidden items-center lg:flex" onPointerLeave={() => setHighlight(null)}>
            {NAV_LINKS.map((link) => {
              const current = isCurrent(link.href);
              return (
                <li key={link.href} onPointerEnter={moveHighlight}>
                  <Link
                    href={link.href}
                    aria-current={current ? (link.href.startsWith("/#") ? "location" : "page") : undefined}
                    className={cn(barLinkClass, current && "!text-foreground")}
                  >
                    {link.label}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute inset-x-3 bottom-1 h-0.5 origin-left rounded-full bg-brand transition-transform duration-500 ease-out motion-reduce:transition-none xl:inset-x-4",
                        current ? "scale-x-100" : "scale-x-0",
                      )}
                    />
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-1.5">
            {!menuOpen && <ThemeToggle className="size-11" />}
            <div className="hidden lg:block">
              <LoginMenu className={barLinkClass} />
            </div>
            <Link href={DEMO_HREF} onClick={() => setMenuOpen(false)} className={cn(brandButton, "h-11 px-5 text-sm max-sm:hidden")}>
              {DEMO_LABEL}
            </Link>
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              className={cn("relative flex size-11 cursor-pointer items-center justify-center rounded-full text-foreground hover:bg-foreground/[0.07] lg:hidden", focusRing)}
            >
              {/* Two lines that cross into an X. */}
              {["-translate-y-1", "translate-y-1"].map((closed, index) => (
                <span
                  key={closed}
                  aria-hidden="true"
                  className={cn(
                    "absolute h-0.5 w-5 rounded-full bg-current transition-[translate,rotate] duration-300 motion-reduce:transition-none",
                    menuOpen ? (index === 0 ? "rotate-45" : "-rotate-45") : closed,
                  )}
                />
              ))}
            </button>
          </div>
        </nav>

        {menuOpen && (
          <div
            id="mobile-menu"
            className="animate-menu-in fixed inset-0 flex flex-col gap-10 overflow-y-auto bg-cobalt-900 px-5 pb-8 pt-28 text-white sm:px-8 lg:hidden"
          >
            <ul className="flex flex-col">
              {NAV_LINKS.map((link) => (
                <li key={link.href} className="border-b border-white/15">
                  <Link
                    href={link.href}
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-md py-3 font-display text-[2.5rem] font-light leading-tight tracking-[-0.02em] outline-none focus-visible:ring-[3px] focus-visible:ring-white/70"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>

            <div>
              <p className="text-sm text-white/75">Log in as</p>
              <ul className="mt-3 grid grid-cols-2 gap-2">
                {LOGIN_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className={cn(
                        "flex min-h-24 items-start justify-between rounded-2xl p-4 outline-none focus-visible:ring-[3px] focus-visible:ring-white/70",
                        link.tone,
                      )}
                    >
                      <span className="self-end font-display text-2xl leading-none">{link.label}</span>
                      <ArrowUpRight className="size-4" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href={DEMO_HREF}
              onClick={() => setMenuOpen(false)}
              className="mt-auto flex min-h-13 shrink-0 items-center justify-center rounded-full bg-white font-semibold text-cobalt-900 outline-none focus-visible:ring-[3px] focus-visible:ring-white/70 sm:hidden"
            >
              {DEMO_LABEL}
            </Link>
          </div>
        )}
      </header>
    </>
  );
}
