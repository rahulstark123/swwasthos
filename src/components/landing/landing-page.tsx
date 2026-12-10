"use client";

import BrandMark, { BRAND_WORDMARK } from "@/components/brand/brand-mark";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useToast } from "@/components/toast";
import { sendDemoRequest } from "./demo-request";
import { PhoneField } from "@/components/onboarding/ui";
import { DEFAULT_COUNTRY } from "@/lib/phone";
import {
  faqs,
  features,
  painsNew,
  painsOld,
  plans,
  specialties,
} from "./landing-data";
import PlanComparison from "@/components/plans/plan-comparison";

type Icon = { name: string; className?: string };

function MaterialIcon({ name, className = "" }: Icon) {
  return (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
      {name}
    </span>
  );
}

function Logo({ size = 32 }: { size?: number }) {
  return <BrandMark size={size} />;
}

/** Staggered entrance delay for the hero, in milliseconds. */
const rise = (ms: number) => ({ "--rise-delay": `${ms}ms` }) as CSSProperties;

/**
 * Fades and lifts its content in the first time it scrolls into view. Content is visible
 * from the start for visitors who prefer reduced motion (handled in CSS).
 */
function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal ${shown ? "is-in" : ""} ${className}`}
      style={{ "--reveal-delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </div>
  );
}

/** Small uppercase label above a section heading, with a short accent line. */
function Eyebrow({ children, tone = "success" }: { children: ReactNode; tone?: "success" | "soft" }) {
  return (
    <span className={`inline-flex items-center gap-2 font-label text-label-sm uppercase tracking-wider ${tone === "soft" ? "text-soft-mint" : "text-success"}`}>
      <span aria-hidden="true" className={`h-px w-6 ${tone === "soft" ? "bg-soft-mint" : "bg-emerald"}`} />
      {children}
    </span>
  );
}

const navItems = [
  { href: "#specialties", label: "Product" },
  { href: "#problem-solution", label: "Solutions" },
  { href: "#features", label: "Features" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "Resources" },
];

const navLinkClass =
  "font-label text-label-lg text-on-surface-variant transition-colors duration-state-change hover:text-on-surface";

// Two separate sign-in experiences: the clinic workspace and the patient portal.
const loginOptions = [
  { href: "/login", label: "Staff", desc: "Doctors, receptionists and admins", icon: "stethoscope" },
  { href: "/login?as=patient", label: "Patient", desc: "Your appointments, prescriptions and bills", icon: "person" },
];

function LoginMenu() {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1 rounded-full bg-transparent px-gutter-md py-2 font-label text-label-lg text-on-surface transition-colors duration-state-change hover:bg-surface-container-low"
      >
        Login
        <MaterialIcon name="expand_more" className={`text-title-md transition-transform duration-state-change ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div role="menu" className="saas-shadow absolute right-0 top-full z-50 mt-2 w-72 rounded-lg border border-outline-variant bg-surface p-2">
          {loginOptions.map((o) => (
            <Link
              key={o.href}
              role="menuitem"
              href={o.href}
              onClick={() => setOpen(false)}
              className="flex items-start gap-gutter-md rounded-md p-gutter-md hover:bg-surface-container-low focus:bg-surface-container-low"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-soft-mint text-on-soft-mint">
                <MaterialIcon name={o.icon} className="text-title-md" />
              </span>
              <span>
                <span className="block font-label text-label-lg text-on-surface">{o.label}</span>
                <span className="block font-body text-body-sm text-on-surface-variant">{o.desc}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

// Feature bento: the first, fourth and sixth cards are wider, so each row fills the grid.
const wideFeature = new Set([0, 3, 5]);

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoSent, setDemoSent] = useState(false);
  const [heroSent, setHeroSent] = useState(false);
  const toast = useToast();
  const [heroBusy, setHeroBusy] = useState(false);
  const [heroPhone, setHeroPhone] = useState({ country: DEFAULT_COUNTRY as string, national: "" });
  const [demoBusy, setDemoBusy] = useState(false);
  const [activeSpec, setActiveSpec] = useState<(typeof specialties)[number]["id"]>("gp");
  const [annual, setAnnual] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setScrolled(window.scrollY > 8));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const openDemo = () => {
    setDemoSent(false);
    setDemoOpen(true);
  };

  const spec = specialties.find((s) => s.id === activeSpec) ?? specialties[0];

  return (
    <div className="rasim-look">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-on-surface focus:shadow-lg"
      >
        Skip to content
      </a>

      {/* STICKY NAVIGATION BAR: transparent at the top, frosted glass once the page scrolls */}
      <header
        className={`sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 ${
          scrolled
            ? "border-outline-variant/70 bg-surface/80 shadow-[0_10px_30px_-18px_rgba(10,10,10,0.35)] backdrop-blur-xl"
            : "border-transparent bg-background/0"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-gutter-md px-gutter-md md:px-page-margin">
          <Link
            href="/"
            onClick={(e) => {
              // Already on the landing page: scroll to the very top instead of following the link.
              if (window.location.pathname !== "/") return;
              e.preventDefault();
              const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
              window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
            }}
            aria-label={`${BRAND_WORDMARK}, back to top`}
            className="inline-flex items-center gap-gutter-sm rounded-sm"
          >
            <Logo />
            <span className="font-headline text-title-md tracking-tight text-on-surface">{BRAND_WORDMARK}</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-gutter-lg md:flex">
            {navItems.map((n) => (
              <a key={n.href} href={n.href} className={navLinkClass}>
                {n.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-gutter-sm md:flex">
            <LoginMenu />
            <button
              type="button"
              onClick={openDemo}
              className="inline-flex items-center justify-center rounded-full bg-primary px-gutter-md py-2.5 font-label text-label-lg text-on-primary shadow-[0_8px_20px_-10px_rgba(10,10,10,0.6)] transition-[background-color,transform] duration-state-change hover:bg-primary-hover active:scale-[0.98]"
            >
              Book a Demo
            </button>
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low md:hidden"
          >
            <MaterialIcon name="menu" className="text-title-lg" />
          </button>
        </div>

        {menuOpen && (
          <div id="mobile-menu" className="border-t border-outline-variant bg-surface px-gutter-md py-gutter-lg md:hidden">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-gutter-md">
              {navItems.map((n) => (
                <a key={n.href} href={n.href} onClick={() => setMenuOpen(false)} className="py-1 font-label text-label-lg text-on-surface">
                  {n.label}
                </a>
              ))}
              <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-sm">
                <div className="grid grid-cols-2 gap-gutter-sm">
                  {loginOptions.map((o) => (
                    <Link
                      key={o.href}
                      href={o.href}
                      className="inline-flex items-center justify-center gap-1.5 rounded-sm border border-outline-variant bg-surface py-2.5 font-label text-label-lg text-on-surface"
                    >
                      <MaterialIcon name={o.icon} className="text-title-md" />
                      {o.label} login
                    </Link>
                  ))}
                </div>
                <button type="button" onClick={openDemo} className="w-full rounded-full bg-primary py-2.5 font-label text-label-lg text-on-primary">
                  Book a Demo
                </button>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main id="main" className="flex-1">
        {/* HERO */}
        <section id="top" className="relative overflow-hidden px-gutter-md pb-16 pt-10 md:px-page-margin lg:pb-24 lg:pt-16">
          <div aria-hidden="true" className="hero-glow pointer-events-none absolute inset-0" />
          <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-x-0 top-0 h-[560px] opacity-70" />

          <div className="relative mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-gutter-xl lg:grid-cols-12">
            <div className="flex flex-col gap-gutter-lg lg:col-span-6">
              <div
                className="rise inline-flex items-center gap-gutter-sm self-start rounded-full border border-outline-variant bg-surface/80 px-3 py-1.5 shadow-[0_4px_14px_-8px_rgba(10,10,10,0.35)] backdrop-blur"
                style={rise(0)}
              >
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald opacity-60 motion-reduce:animate-none" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald" />
                </span>
                <span className="font-label text-label-sm uppercase tracking-wider text-on-soft-mint">
                  HEALTHCARE MANAGEMENT SOFTWARE FOR HOSPITALS, CLINICS &amp; BEYOND
                </span>
              </div>

              <div className="rise flex flex-col gap-gutter-md" style={rise(80)}>
                <h1 className="font-display text-display-lg-mobile text-balance text-on-surface lg:text-display-lg">
                  The complete <span className="text-gradient">operating system</span> for healthcare.
                </h1>
                <p className="font-body text-body-lg text-pretty text-on-surface-variant">
                  Manage patient queues, digital prescriptions, billing, and patient
                  follow-ups—purpose-built for doctors, care teams, polyclinics and hospitals of every size.
                </p>
              </div>

              <div className="rise flex flex-wrap items-center gap-gutter-sm" style={rise(160)}>
                {["General Physicians", "Dental Care", "Dermatology", "Polyclinics", "Hospitals"].map((t) => (
                  <span key={t} className="rounded-sm border border-outline-variant bg-surface/80 px-3 py-1 font-label text-label-md text-on-surface backdrop-blur">
                    {t}
                  </span>
                ))}
              </div>

              <div className="rise" style={rise(220)}>
                {heroSent ? (
                  <p className="font-label text-label-md text-success" role="status">
                    Thank you! Our onboarding specialist will call you shortly.
                  </p>
                ) : (
                  <form
                    id="hero-callback-form"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (heroBusy) return;
                      const data = new FormData(e.currentTarget);
                      setHeroBusy(true);
                      const result = await sendDemoRequest({
                        source: "hero",
                        name: String(data.get("firstName") ?? ""),
                        workEmail: String(data.get("email") ?? ""),
                        phoneCountry: heroPhone.country,
                        phone: heroPhone.national,
                      });
                      setHeroBusy(false);
                      if (result.ok) setHeroSent(true);
                      else toast.error(result.error);
                    }}
                    className="saas-shadow flex flex-col items-stretch gap-2 rounded-lg border border-outline-variant bg-surface/90 p-2 backdrop-blur transition-[border-color,box-shadow] duration-300 focus-within:border-emerald focus-within:shadow-[0_0_0_4px_rgba(10,10,10,0.12),0_20px_48px_-12px_rgba(10,10,10,0.18)]"
                  >
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="flex min-w-0 flex-col px-3 py-1">
                        <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">First name</span>
                        <input
                          type="text"
                          name="firstName"
                          required
                          autoComplete="given-name"
                          placeholder="e.g. Maya"
                          className="w-full border-0 bg-transparent p-0 font-body text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:ring-0"
                        />
                      </label>
                      <label className="flex min-w-0 flex-col px-3 py-1">
                        <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">Work email</span>
                        <input
                          type="email"
                          name="email"
                          required
                          autoComplete="email"
                          placeholder="you@organisation.com"
                          className="w-full border-0 bg-transparent p-0 font-body text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:ring-0"
                        />
                      </label>
                    </div>
                    <div className="flex flex-col gap-2">
                      <PhoneField
                        id="hero-phone"
                        label="Mobile number"
                        country={heroPhone.country}
                        national={heroPhone.national}
                        onCountry={(c) => setHeroPhone((p) => ({ ...p, country: c }))}
                        onNational={(v) => setHeroPhone((p) => ({ ...p, national: v }))}
                      />
                      <button
                        type="submit"
                        className="group inline-flex w-full shrink-0 items-center justify-center gap-gutter-sm rounded-full bg-primary px-gutter-lg py-3 font-label text-label-lg text-on-primary shadow-[0_8px_20px_-10px_rgba(10,10,10,0.6)] transition-[background-color,transform] duration-state-change hover:bg-primary-hover active:scale-[0.98]"
                      >
                        <span>{heroBusy ? "Sending…" : "Get Free Demo"}</span>
                        <MaterialIcon name="arrow_forward" className="text-title-md transition-transform duration-state-change group-hover:translate-x-0.5" />
                      </button>
                    </div>
                  </form>
                )}
              </div>

              <div className="rise flex flex-wrap items-center gap-x-gutter-lg gap-y-gutter-sm text-on-surface-variant" style={rise(280)}>
                <div className="inline-flex items-center gap-1.5">
                  <MaterialIcon name="lock" className="text-title-md text-success" />
                  <span className="font-label text-label-md">100% Data Ownership</span>
                </div>
                <div className="inline-flex items-center gap-1.5">
                  <MaterialIcon name="schedule" className="text-title-md text-success" />
                  <span className="font-label text-label-md">15-Min Onboarding</span>
                </div>
              </div>
            </div>

            {/* Workspace preview */}
            <div className="rise relative flex flex-col gap-gutter-md lg:col-span-6" style={rise(160)}>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-6 -z-10 rounded-[32px] blur-3xl"
                style={{ background: "linear-gradient(135deg, rgba(10,10,10,0.22), rgba(10,10,10,0.12))" }}
              />
              <div className="saas-shadow overflow-hidden rounded-xl border border-outline-variant bg-surface">
                <div className="flex items-center justify-between border-b border-outline-variant bg-surface-container-low px-gutter-md py-3">
                  <div className="flex items-center gap-gutter-sm">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary font-label text-label-md text-on-primary">SK</div>
                    <p className="font-label text-label-md text-on-surface">Sanjeevani Health • Morning OPD</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-soft-mint px-2.5 py-0.5 font-label text-label-md text-on-soft-mint">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald" />
                    Live Queue
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-px border-b border-outline-variant bg-outline-variant sm:grid-cols-4">
                  <div className="bg-surface p-3">
                    <p className="font-label text-label-md text-on-surface-variant">Appointments</p>
                    <p className="mt-0.5 font-headline text-title-lg tabular-nums text-on-surface">28</p>
                  </div>
                  <div className="bg-surface p-3">
                    <p className="font-label text-label-md text-on-surface-variant">Total Patients</p>
                    <p className="mt-0.5 font-headline text-title-lg tabular-nums text-on-surface">1,240</p>
                  </div>
                  <div className="bg-surface p-3">
                    <p className="font-label text-label-md text-on-surface-variant">Revenue</p>
                    <p className="mt-0.5 font-headline text-title-lg tabular-nums text-on-surface">₹18,500</p>
                  </div>
                  <div className="bg-surface p-3">
                    <p className="font-label text-label-md text-on-surface-variant">Waiting</p>
                    <p className="mt-0.5 font-headline text-title-lg tabular-nums text-warning">4</p>
                  </div>
                </div>

                <div className="flex flex-col gap-2 p-gutter-md">
                  <div className="flex items-center justify-between rounded-full bg-surface-container-low p-2.5">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="font-mono text-mono-md font-bold text-primary">#T-12</span>
                      <div>
                        <p className="font-label text-label-lg text-on-surface">Aarav Patel (34M)</p>
                        <p className="font-body text-body-sm text-on-surface-variant">Follow-up • 10:15 AM</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-success-container px-2 py-0.5 font-label text-label-md text-on-success-container">In Room 1</span>
                  </div>
                  <div className="flex items-center justify-between rounded-sm border border-outline-variant bg-background p-2.5">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="font-mono text-mono-md text-on-surface-variant">#T-13</span>
                      <div>
                        <p className="font-label text-label-lg text-on-surface">Sunita Verma (52F)</p>
                        <p className="font-body text-body-sm text-on-surface-variant">General OPD • 10:30 AM</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-warning-container px-2 py-0.5 font-label text-label-md text-on-warning-container">Waiting 12m</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
                <div className="card-shadow flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface p-gutter-md">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-md text-success">Digital Prescription (Rx #4092)</span>
                    <MaterialIcon name="prescriptions" className="text-title-md text-success" />
                  </div>
                  <p className="font-label text-label-lg text-on-surface">Tab. Telmisartan 40mg</p>
                  <p className="font-body text-body-sm text-on-surface-variant">1-0-0 • After breakfast (30 days)</p>
                </div>
                <div className="card-shadow float-y flex flex-col justify-between gap-2 rounded-lg bg-primary p-gutter-md text-on-primary" style={{ animationDelay: "-3s" }}>
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-md text-soft-mint">Payment Settled</span>
                    <MaterialIcon name="verified" className="text-title-md text-soft-mint" />
                  </div>
                  <p className="font-headline text-headline-md tabular-nums text-on-primary">₹600 Paid</p>
                  <p className="font-body text-body-sm text-soft-mint">Receipt sent to patient</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CAPABILITY TICKER */}
        <section aria-label="Product capabilities" className="ticker relative overflow-hidden border-y border-outline-variant bg-surface/70 py-4">
          <div className="ticker-track flex w-max items-center gap-10 pr-10">
            {[...features, ...features].map((f, i) => (
              <span
                key={`${f.title}-${i}`}
                aria-hidden={i >= features.length ? true : undefined}
                className="inline-flex items-center gap-2 whitespace-nowrap font-label text-label-lg text-on-surface-variant"
              >
                <MaterialIcon name={f.icon} className="text-title-md text-emerald" />
                {f.title}
              </span>
            ))}
          </div>
        </section>

        {/* DOCTOR ENROLMENT */}
        <section className="px-gutter-md py-section md:px-page-margin">
          <Reveal>
            <div
              className="relative mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-gutter-xl overflow-hidden rounded-xl bg-primary p-gutter-xl text-on-primary md:grid-cols-[1.2fr_1fr] md:p-section"
              style={{
                backgroundImage:
                  "radial-gradient(520px circle at 100% 0%, rgba(255,255,255,0.11), transparent 60%), radial-gradient(420px circle at 0% 100%, rgba(255,255,255,0.09), transparent 60%)",
              }}
            >
              <div className="flex flex-col gap-gutter-md">
                <Eyebrow tone="soft">FOR DOCTORS AND MEDICAL EXPERTS</Eyebrow>
                <h2 className="font-headline text-headline-lg-mobile text-balance text-on-primary lg:text-headline-lg">Are you a doctor? Enroll now and make your work easier.</h2>
                <p className="font-body text-body-lg text-soft-mint">
                  Set up your profile once. Write prescriptions in a few taps, see your queue live, and never miss a follow-up again.
                </p>
                <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-sm">
                  <Link href="/signup" className="group inline-flex items-center gap-2 rounded-full bg-surface px-gutter-lg py-3 font-label text-label-lg text-primary shadow-[0_10px_24px_-12px_rgba(0,0,0,0.4)] transition-[background-color,transform] duration-state-change hover:bg-soft-mint active:scale-[0.98]">
                    Enroll as a doctor
                    <MaterialIcon name="arrow_forward" className="text-title-md transition-transform duration-state-change group-hover:translate-x-0.5" />
                  </Link>
                  <Link href="/login" className="font-label text-label-lg text-soft-mint underline underline-offset-4 hover:text-on-primary">
                    Already enrolled? Sign in
                  </Link>
                </div>
              </div>
              <ul className="flex flex-col gap-gutter-md">
                {[
                  { icon: "edit_note", title: "Prescriptions in a few taps", desc: "Reusable templates, drug and dose lookup, and instructions in the patient's language." },
                  { icon: "confirmation_number", title: "Your queue, live", desc: "See who is waiting and who is next, without leaving your consultation." },
                  { icon: "event_repeat", title: "Follow-ups that never slip", desc: "Reminders for every follow-up, so your patients come back on time." },
                ].map((b) => (
                  <li key={b.title} className="flex items-start gap-gutter-md rounded-lg border border-soft-mint/25 bg-on-primary/5 p-gutter-md backdrop-blur-sm transition-colors duration-state-change hover:bg-on-primary/10">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-on-primary/10 text-on-primary">
                      <MaterialIcon name={b.icon} className="text-title-lg" />
                    </span>
                    <div>
                      <p className="font-title text-title-md text-on-primary">{b.title}</p>
                      <p className="mt-1 font-body text-body-sm text-soft-mint">{b.desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </section>

        {/* SPECIALTY TABS */}
        <section id="specialties" className="px-gutter-md py-section md:px-page-margin">
          <Reveal className="mx-auto flex max-w-[1200px] flex-col gap-gutter-xl">
            <div className="flex max-w-2xl flex-col gap-gutter-sm">
              <Eyebrow>TAILORED BY SPECIALTY</Eyebrow>
              <h2 className="font-headline text-headline-lg-mobile text-balance text-on-surface lg:text-headline-lg">
                Built for How Your Organisation Actually Works.
              </h2>
              <p className="font-body text-body-lg text-pretty text-on-surface-variant">
                Select your practice type to preview tailored consultation and follow-up workflows.
              </p>
            </div>

            <div className="flex flex-col gap-gutter-lg">
              <div role="tablist" aria-label="Specialties" className="flex flex-wrap items-center gap-gutter-sm">
                {specialties.map((s) => {
                  const active = s.id === activeSpec;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-controls="spec-panel"
                      onClick={() => setActiveSpec(s.id)}
                      className={`rounded-full px-gutter-md py-2 font-label text-label-lg transition-[background-color,color,transform] duration-state-change active:scale-[0.97] ${
                        active
                          ? "bg-primary text-on-primary shadow-[0_8px_18px_-10px_rgba(10,10,10,0.7)]"
                          : "border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>

              <div id="spec-panel" role="tabpanel" className="card-shadow relative overflow-hidden rounded-xl border border-outline-variant bg-surface p-gutter-lg md:p-gutter-xl">
                <div aria-hidden="true" className="hairline-top absolute inset-x-0 top-0 h-px" />
                <div className="grid grid-cols-1 items-center gap-gutter-lg lg:grid-cols-12">
                  <div key={spec.id} className="rise flex flex-col gap-gutter-md lg:col-span-7" style={rise(0)}>
                    <h3 className="font-headline text-headline-md text-on-surface">{spec.title}</h3>
                    <p className="font-body text-body-md text-on-surface-variant">{spec.desc}</p>
                    <div className="flex flex-wrap gap-gutter-sm">
                      {spec.tags.map((t) => (
                        <span key={t} className="rounded-sm bg-soft-mint px-3 py-1 font-label text-label-md text-on-soft-mint">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div key={`${spec.id}-card`} className="rise flex flex-col gap-2 rounded-lg border border-outline-variant bg-background p-gutter-md lg:col-span-5" style={rise(90)}>
                    <p className="font-label text-label-md text-success">{spec.card.heading}</p>
                    {spec.card.lines.map((l) => (
                      <p key={l} className="font-body text-body-sm text-on-surface">{l}</p>
                    ))}
                    {spec.card.footnote && (
                      <p className="pt-1 font-body text-body-sm text-on-surface-variant">{spec.card.footnote}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* PROBLEM / SOLUTION */}
        <section id="problem-solution" className="border-y border-outline-variant bg-surface px-gutter-md py-section md:px-page-margin">
          <Reveal className="mx-auto flex max-w-[1200px] flex-col gap-gutter-xl">
            <div className="flex max-w-2xl flex-col gap-gutter-sm">
              <h2 className="font-headline text-headline-lg-mobile text-balance text-on-surface lg:text-headline-lg">
                Your Team Deserves Better Than Registers and Spreadsheets.
              </h2>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-gutter-lg lg:grid-cols-2">
              <div className="flex h-full flex-col gap-gutter-lg rounded-lg border border-outline-variant bg-background p-gutter-xl">
                <div className="flex items-center justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-md">
                  <h3 className="font-headline text-headline-md text-on-surface">Traditional Management</h3>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-error-container text-on-error-container">
                    <MaterialIcon name="close" className="text-title-md" />
                  </span>
                </div>
                <ul className="flex flex-col gap-gutter-md font-body text-body-md text-on-surface">
                  {painsOld.map((p) => (
                    <li key={p} className="flex items-center gap-gutter-sm">
                      <MaterialIcon name="cancel" className="text-title-md text-error" />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="card-shadow relative flex h-full flex-col gap-gutter-lg overflow-hidden rounded-lg bg-primary p-gutter-xl text-on-primary">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{ backgroundImage: "radial-gradient(420px circle at 100% 0%, rgba(255,255,255,0.10), transparent 60%)" }}
                />
                <div className="relative flex items-center justify-between gap-gutter-sm border-b border-emerald pb-gutter-md">
                  <h3 className="font-headline text-headline-md text-on-primary">With Swwasth OS</h3>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald text-on-emerald">
                    <MaterialIcon name="check" className="text-title-md" />
                  </span>
                </div>
                <ul className="relative flex flex-col gap-gutter-md font-body text-body-md text-on-primary">
                  {painsNew.map((p) => (
                    <li key={p} className="flex items-center gap-gutter-sm">
                      <MaterialIcon name="check_circle" className="text-title-md text-soft-mint" />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Reveal>
        </section>

        {/* TWO EXPERIENCES: staff workspace and patient portal */}
        <section id="two-views" className="px-gutter-md py-section md:px-page-margin" aria-labelledby="two-views-title">
          <Reveal className="mx-auto flex max-w-[1200px] flex-col gap-gutter-xl">
            <div className="flex max-w-2xl flex-col gap-gutter-sm">
              <Eyebrow>ONE PLATFORM, TWO EXPERIENCES</Eyebrow>
              <h2 id="two-views-title" className="font-headline text-headline-lg-mobile text-balance text-on-surface lg:text-headline-lg">
                Built for Your Care Team. Made Clear for Your Patients.
              </h2>
              <p className="font-body text-body-lg text-pretty text-on-surface-variant">
                Doctors and staff work in the staff workspace. Patients sign in to their own portal and only ever see their own records.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-gutter-lg lg:grid-cols-2">
              {/* Staff */}
              <article className="card-shadow relative flex flex-col gap-gutter-lg overflow-hidden rounded-xl bg-primary p-gutter-xl text-on-primary">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{ backgroundImage: "radial-gradient(460px circle at 100% 0%, rgba(255,255,255,0.09), transparent 60%)" }}
                />
                <div className="relative flex items-center gap-gutter-md">
                  <span className="flex h-12 w-12 items-center justify-center rounded-md bg-emerald text-on-emerald">
                    <MaterialIcon name="stethoscope" className="text-title-lg" />
                  </span>
                  <div>
                    <p className="font-label text-label-sm uppercase tracking-wider text-soft-mint">For doctors and staff</p>
                    <h3 className="font-headline text-headline-md text-on-primary">Staff workspace</h3>
                  </div>
                </div>
                <ul className="relative flex flex-col gap-gutter-md font-body text-body-md text-on-primary">
                  {[
                    "Live patient queue and appointments",
                    "Patient records, consultations and allergy alerts",
                    "Digital prescriptions the doctor reviews and signs",
                    "Billing, reports and role-based staff access",
                  ].map((t) => (
                    <li key={t} className="flex items-start gap-gutter-sm">
                      <MaterialIcon name="check_circle" className="mt-0.5 text-title-md text-soft-mint" />
                      {t}
                    </li>
                  ))}
                </ul>
                <div className="relative mt-auto flex flex-wrap gap-gutter-sm pt-gutter-sm">
                  <Link href="/login" className="group inline-flex items-center gap-gutter-sm rounded-full bg-surface px-gutter-lg py-3 font-label text-label-lg text-on-surface transition-[background-color,transform] duration-state-change hover:bg-soft-mint active:scale-[0.98]">
                    Staff login
                    <MaterialIcon name="arrow_forward" className="text-title-md transition-transform duration-state-change group-hover:translate-x-0.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={openDemo}
                    className="inline-flex items-center rounded-full border border-emerald px-gutter-lg py-3 font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-hover"
                  >
                    Book a demo
                  </button>
                </div>
              </article>

              {/* Patients */}
              <article className="card-shadow flex flex-col gap-gutter-lg rounded-xl border border-outline-variant bg-surface p-gutter-xl">
                <div className="flex items-center gap-gutter-md">
                  <span className="flex h-12 w-12 items-center justify-center rounded-md bg-soft-mint text-on-soft-mint">
                    <MaterialIcon name="person" className="text-title-lg" />
                  </span>
                  <div>
                    <p className="font-label text-label-sm uppercase tracking-wider text-success">For patients</p>
                    <h3 className="font-headline text-headline-md text-on-surface">Patient portal</h3>
                  </div>
                </div>
                <ul className="flex flex-col gap-gutter-md font-body text-body-md text-on-surface">
                  {[
                    "See upcoming appointments with your provider",
                    "View prescriptions your doctor has signed",
                    "Check bills and payments",
                    "Get reminders for follow-up visits",
                  ].map((t) => (
                    <li key={t} className="flex items-start gap-gutter-sm">
                      <MaterialIcon name="check_circle" className="mt-0.5 text-title-md text-success" />
                      {t}
                    </li>
                  ))}
                </ul>
                <p className="rounded-md bg-surface-container-low px-gutter-md py-gutter-sm font-body text-body-sm text-on-surface-variant">
                  Patients get access through their healthcare provider, so records always stay linked to the right person.
                </p>
                <div className="mt-auto flex flex-wrap gap-gutter-sm">
                  <Link href="/login?as=patient" className="group inline-flex items-center gap-gutter-sm rounded-full bg-primary px-gutter-lg py-3 font-label text-label-lg text-on-primary shadow-[0_8px_20px_-10px_rgba(10,10,10,0.6)] transition-[background-color,transform] duration-state-change hover:bg-primary-hover active:scale-[0.98]">
                    Patient login
                    <MaterialIcon name="arrow_forward" className="text-title-md transition-transform duration-state-change group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </article>
            </div>
          </Reveal>
        </section>

        {/* FEATURES: bento grid */}
        <section id="features" className="px-gutter-md py-section md:px-page-margin">
          <Reveal className="mx-auto flex max-w-[1200px] flex-col gap-gutter-xl">
            <div className="flex max-w-2xl flex-col gap-gutter-sm">
              <Eyebrow>CORE CAPABILITIES</Eyebrow>
              <h2 className="font-headline text-headline-lg-mobile text-balance text-on-surface lg:text-headline-lg">
                Everything Your Organisation Needs. One Simple Platform.
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-gutter-lg md:grid-cols-2 lg:grid-cols-3">
              {features.map((f, i) => (
                <article
                  key={f.title}
                  className={`group relative flex h-full flex-col gap-gutter-md overflow-hidden rounded-lg border border-outline-variant bg-surface p-gutter-lg transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-emerald/60 hover:shadow-[0_20px_40px_-24px_rgba(10,10,10,0.35)] ${
                    wideFeature.has(i) ? "lg:col-span-2" : ""
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-emerald/0 blur-2xl transition-colors duration-500 group-hover:bg-emerald/15"
                  />
                  <div className="relative flex h-11 w-11 items-center justify-center rounded-sm bg-soft-mint text-on-soft-mint transition-transform duration-300 group-hover:scale-105">
                    <MaterialIcon name={f.icon} className="text-title-lg" />
                  </div>
                  <h3 className="relative font-title text-title-md text-on-surface">{f.title}</h3>
                  <p className="relative font-body text-body-md text-on-surface-variant">{f.desc}</p>
                </article>
              ))}
            </div>
          </Reveal>
        </section>

        {/* PRICING */}
        <section id="pricing" className="border-y border-outline-variant bg-surface px-gutter-md py-section md:px-page-margin">
          <Reveal className="mx-auto flex max-w-[1200px] flex-col gap-gutter-xl">
            <div className="flex flex-col items-center gap-gutter-md text-center">
              <h2 className="font-headline text-headline-lg-mobile text-balance text-on-surface lg:text-headline-lg">
                Simple Pricing. No Surprises.
              </h2>
              <div className="flex flex-col items-center gap-gutter-sm pt-gutter-xs">
                <div className="inline-flex items-center rounded-full border border-outline-variant bg-surface-container-low p-1" role="group" aria-label="Billing period">
                  <button
                    type="button"
                    aria-pressed={!annual}
                    onClick={() => setAnnual(false)}
                    className={`rounded-full px-gutter-md py-2 font-label text-label-lg transition-[background-color,color] duration-state-change ${
                      !annual ? "bg-primary text-on-primary shadow-[0_6px_14px_-8px_rgba(10,10,10,0.7)]" : "text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    aria-pressed={annual}
                    onClick={() => setAnnual(true)}
                    className={`rounded-full px-gutter-md py-2 font-label text-label-lg transition-[background-color,color] duration-state-change ${
                      annual ? "bg-primary text-on-primary shadow-[0_6px_14px_-8px_rgba(10,10,10,0.7)]" : "text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    Annual
                  </button>
                </div>
                <p className="font-label text-label-md text-success">
                  Annual billing (Proposed offer: ~20% savings, subject to final commercial terms)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-2 xl:grid-cols-4">
              {plans.map((p) => (
                <article
                  key={p.key}
                  className={`relative flex h-full flex-col justify-between gap-gutter-lg rounded-lg p-gutter-xl transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 ${
                    p.featured
                      ? "saas-shadow border-2 border-primary bg-surface"
                      : "border border-outline-variant bg-background hover:shadow-[0_18px_36px_-24px_rgba(10,10,10,0.3)]"
                  }`}
                >
                  {p.featured && <span aria-hidden="true" className="hairline-top absolute inset-x-6 -top-px h-px" />}
                  <div className="flex flex-col gap-gutter-lg">
                    <div>
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <h3 className="font-title text-title-lg text-on-surface">{p.name}</h3>
                        {p.featured && (
                          <span className="rounded-full bg-soft-mint px-2.5 py-1 font-label text-label-md text-on-soft-mint">Recommended</span>
                        )}
                      </div>
                      <p className="mt-1 font-body text-body-sm text-on-surface-variant">{p.tagline}</p>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="font-headline text-headline-lg tabular-nums text-on-surface transition-opacity duration-300">
                        {annual ? p.annual : p.monthly}
                      </span>
                      <span className="font-body text-body-md text-on-surface-variant">/month</span>
                    </div>
                    <ul className="flex flex-col gap-3 border-t border-outline-variant pt-gutter-sm font-body text-body-md text-on-surface">
                      {p.features.map((f) => (
                        <li key={f} className="flex items-center gap-gutter-sm">
                          <MaterialIcon name="check" className="text-title-md text-success" />
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                  {p.href ? (
                    <Link
                      href={p.href}
                      className={`block w-full rounded-sm py-3 text-center font-label text-label-lg transition-[background-color,transform] duration-state-change active:scale-[0.98] ${
                        p.featured
                          ? "bg-primary text-on-primary shadow-[0_8px_20px_-10px_rgba(10,10,10,0.6)] hover:bg-primary-hover"
                          : "border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low"
                      }`}
                    >
                      {p.cta}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={openDemo}
                      className={`w-full rounded-sm py-3 font-label text-label-lg transition-[background-color,transform] duration-state-change active:scale-[0.98] ${
                        p.featured
                          ? "bg-primary text-on-primary shadow-[0_8px_20px_-10px_rgba(10,10,10,0.6)] hover:bg-primary-hover"
                          : "border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low"
                      }`}
                    >
                      {p.cta}
                    </button>
                  )}
                </article>
              ))}
            </div>

            <div className="flex flex-col gap-gutter-md">
              <h3 className="text-center font-title text-title-lg text-on-surface">Compare every module</h3>
              <PlanComparison />
            </div>

            <p className="text-center font-body text-body-md text-on-surface-variant">
              Hospital groups or clinics above 50,000 active patients?{" "}
              <button type="button" onClick={openDemo} className="font-label text-label-lg text-primary underline underline-offset-4">
                Talk to us about a custom plan
              </button>
              .
            </p>
          </Reveal>
        </section>

        {/* FAQ */}
        <section id="faq" className="px-gutter-md py-section md:px-page-margin">
          <Reveal className="mx-auto flex max-w-3xl flex-col gap-gutter-xl">
            <div className="flex flex-col items-center gap-gutter-sm text-center">
              <Eyebrow>FREQUENTLY ASKED QUESTIONS</Eyebrow>
              <h2 className="font-headline text-headline-lg-mobile text-on-surface lg:text-headline-lg">
                Common Questions from Administrators
              </h2>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {faqs.map((f, i) => (
                <details key={f.q} open={i === 0} className="group rounded-md border border-outline-variant bg-surface transition-[border-color,box-shadow] duration-300 open:border-emerald/40 open:shadow-[0_14px_30px_-22px_rgba(10,10,10,0.4)]">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-gutter-md rounded-md p-gutter-lg font-title text-title-md text-on-surface transition-colors duration-state-change hover:bg-surface-container-low">
                    <span>{f.q}</span>
                    <MaterialIcon name="expand_more" className="text-title-lg text-on-surface-variant transition-transform duration-300 group-open:rotate-180" />
                  </summary>
                  <div className="px-gutter-lg pb-gutter-lg pt-1">
                    <p className="font-body text-body-md text-on-surface-variant">{f.a}</p>
                  </div>
                </details>
              ))}
            </div>
          </Reveal>
        </section>

        {/* FINAL CTA */}
        <section className="px-gutter-md py-section md:px-page-margin">
          <Reveal>
            <div
              className="relative mx-auto flex max-w-[1200px] flex-col items-center gap-gutter-lg overflow-hidden rounded-xl bg-primary p-gutter-xl text-center text-on-primary lg:p-16"
              style={{
                backgroundImage:
                  "radial-gradient(520px circle at 0% 0%, rgba(255,255,255,0.12), transparent 60%), radial-gradient(520px circle at 100% 100%, rgba(255,255,255,0.11), transparent 60%)",
              }}
            >
              <h2 className="max-w-2xl font-headline text-headline-lg-mobile text-balance text-on-primary lg:text-headline-lg">
                Your Digital Journey Starts Here.
              </h2>
              <p className="max-w-xl font-body text-body-lg text-pretty text-soft-mint">
                Spend less time managing paperwork and more time focusing on your patients.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-gutter-md pt-gutter-xs">
                <button
                  type="button"
                  onClick={openDemo}
                  className="group inline-flex items-center justify-center gap-gutter-sm rounded-full bg-surface px-gutter-xl py-3.5 font-label text-label-lg text-on-surface shadow-[0_12px_28px_-14px_rgba(0,0,0,0.5)] transition-[background-color,transform] duration-state-change hover:bg-soft-mint active:scale-[0.98]"
                >
                  <span>Book Your Free Demo</span>
                  <MaterialIcon name="arrow_forward" className="text-title-md transition-transform duration-state-change group-hover:translate-x-0.5" />
                </button>
                <a
                  href="#pricing"
                  className="inline-flex items-center justify-center rounded-full border border-emerald bg-transparent px-gutter-xl py-3.5 font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-hover"
                >
                  Explore Pricing
                </a>
              </div>
            </div>
          </Reveal>
        </section>

        {/* CONTACT */}
        <section id="contact" className="px-gutter-md py-section md:px-page-margin">
          <Reveal className="mx-auto flex max-w-[1200px] flex-col gap-gutter-xl rounded-xl border border-outline-variant bg-surface p-gutter-xl md:p-section">
            <div className="flex max-w-2xl flex-col gap-gutter-sm">
              <Eyebrow>ANY DOUBTS OR CONFUSION?</Eyebrow>
              <h2 className="font-headline text-headline-lg-mobile text-balance text-on-surface lg:text-headline-lg">Write to us. A real person will reply.</h2>
              <p className="font-body text-body-lg text-on-surface-variant">
                Whether you are choosing a plan, setting up your organisation or stuck on something, send us a message and we will help.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
              {[
                { icon: "mail", title: "General enquiries", desc: "Plans, demos, partnerships and anything else.", email: "hello@swwasthos.online" },
                { icon: "support_agent", title: "Support", desc: "Help with using Swwasth OS, your account or your data.", email: "support@swwasthos.online" },
              ].map((c) => (
                <a key={c.email} href={`mailto:${c.email}`} className="group flex items-start gap-gutter-md rounded-lg border border-outline-variant bg-background p-gutter-lg transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-emerald hover:shadow-[0_18px_36px_-26px_rgba(10,10,10,0.4)]">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm bg-soft-mint text-on-soft-mint transition-transform duration-300 group-hover:scale-105">
                    <MaterialIcon name={c.icon} className="text-title-lg" />
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="font-title text-title-md text-on-surface">{c.title}</span>
                    <span className="font-body text-body-md text-on-surface-variant">{c.desc}</span>
                    <span className="pt-1 font-label text-label-lg text-primary underline underline-offset-4">{c.email}</span>
                  </span>
                </a>
              ))}
            </div>
          </Reveal>
        </section>
      </main>

      {/* RASIM LABS INITIATIVE */}
      <section aria-label="An initiative by Rasim Labs" className="border-t border-outline-variant bg-background px-gutter-md py-12 md:px-page-margin">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-gutter-md sm:flex-row sm:items-center">
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">An initiative by</p>
            <a
              href="https://rasimlabs.store"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-gutter-sm font-headline text-title-lg text-on-surface transition-opacity duration-state-change hover:opacity-70"
            >
              <Image src="/rasim-labs-logo.svg" alt="Rasim Labs logo" width={36} height={36} unoptimized />
              <span>Rasim Labs</span>
            </a>
          </div>
          <p className="max-w-md font-body text-body-md text-on-surface-variant">
            HealthOS X Rasim Labs is an initiative by Rasim Labs, a company making simple, honest software for everyday work.
          </p>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-outline-variant bg-surface px-gutter-md py-12 md:px-page-margin">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-gutter-xl">
          <div className="flex flex-col justify-between gap-gutter-lg md:flex-row md:items-center">
            <div className="flex flex-col gap-gutter-sm">
              <div className="inline-flex items-center gap-gutter-sm">
                <Logo size={28} />
                <span className="font-headline text-title-md text-on-surface">{BRAND_WORDMARK}</span>
              </div>
              <p className="font-body text-body-md text-on-surface-variant">Building simpler healthcare operations for every provider.</p>
            </div>
            <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-gutter-lg gap-y-gutter-sm">
              <a href="#specialties" className="font-label text-label-lg text-on-surface-variant transition-colors duration-state-change hover:text-on-surface">Product</a>
              <a href="#features" className="font-label text-label-lg text-on-surface-variant transition-colors duration-state-change hover:text-on-surface">Features</a>
              <a href="#pricing" className="font-label text-label-lg text-on-surface-variant transition-colors duration-state-change hover:text-on-surface">Pricing</a>
              <a href="/about" className="font-label text-label-lg text-on-surface-variant transition-colors duration-state-change hover:text-on-surface">About Us</a>
              <button type="button" onClick={openDemo} className="font-label text-label-lg text-on-surface-variant transition-colors duration-state-change hover:text-on-surface">Contact</button>
              <a href="/privacy" className="font-label text-label-lg text-on-surface-variant transition-colors duration-state-change hover:text-on-surface">Privacy Policy</a>
              <a href="/terms" className="font-label text-label-lg text-on-surface-variant transition-colors duration-state-change hover:text-on-surface">Terms of Service</a>
            </nav>
          </div>
          <div className="flex flex-col items-center justify-between gap-gutter-sm border-t border-outline-variant pt-gutter-lg font-body text-body-sm text-on-surface-variant sm:flex-row">
            <span>© 2026 Swwasth OS. All rights reserved.</span>
            <span>Everything Your Organisation Needs. One Simple Platform.</span>
          </div>
        </div>
      </footer>

      {/* DEMO MODAL */}
      {demoOpen && (
        <div
          className="rise fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-gutter-md backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-modal-title"
        >
          <div className="saas-shadow flex w-full max-w-md flex-col gap-gutter-lg rounded-xl border border-outline-variant bg-surface p-gutter-xl">
            <div className="flex items-start justify-between gap-gutter-md">
              <div>
                <h3 id="demo-modal-title" className="font-headline text-headline-md text-on-surface">Book Your Free Demo</h3>
                <p className="mt-1 font-body text-body-sm text-on-surface-variant">15-minute walkthrough tailored to your organisation.</p>
              </div>
              <button
                type="button"
                onClick={() => setDemoOpen(false)}
                aria-label="Close modal"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-surface-container-low text-on-surface hover:bg-surface-container"
              >
                <MaterialIcon name="close" className="text-title-md" />
              </button>
            </div>

            {demoSent ? (
              <div className="flex flex-col items-center gap-gutter-sm py-gutter-md text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-soft-mint text-on-soft-mint">
                  <MaterialIcon name="check_circle" className="text-headline-md" />
                </div>
                <h4 className="font-title text-title-lg text-on-surface">Demo Request Received</h4>
                <p className="font-body text-body-md text-on-surface-variant">Our onboarding specialist will call you shortly.</p>
                <button type="button" onClick={() => setDemoOpen(false)} className="mt-2 rounded-full bg-primary px-gutter-lg py-2 font-label text-label-lg text-on-primary">
                  Done
                </button>
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (demoBusy) return;
                  const data = new FormData(e.currentTarget);
                  setDemoBusy(true);
                  const result = await sendDemoRequest({
                    source: "demo-modal",
                    organisation: String(data.get("organisation") ?? ""),
                    name: String(data.get("contactName") ?? ""),
                    workEmail: String(data.get("workEmail") ?? ""),
                  });
                  setDemoBusy(false);
                  if (result.ok) setDemoSent(true);
                  else toast.error(result.error);
                }}
                className="flex flex-col gap-gutter-md"
              >
                <label className="flex flex-col gap-1 font-label text-label-md text-on-surface">
                  Facility or Hospital Name
                  <input required name="organisation" placeholder="e.g. Sanjeevani Health" className="rounded-sm border border-outline-variant bg-background px-3 py-2 font-body text-body-md text-on-surface focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20" />
                </label>
                <label className="flex flex-col gap-1 font-label text-label-md text-on-surface">
                  Your Name
                  <input required name="contactName" placeholder="e.g. Dr. Rajesh Sharma" className="rounded-sm border border-outline-variant bg-background px-3 py-2 font-body text-body-md text-on-surface focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20" />
                </label>
                <label className="flex flex-col gap-1 font-label text-label-md text-on-surface">
                  Work Email
                  <input required type="email" name="workEmail" autoComplete="email" placeholder="you@organisation.com" className="rounded-sm border border-outline-variant bg-background px-3 py-2 font-body text-body-md text-on-surface focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20" />
                </label>
                <button type="submit" className="w-full rounded-full bg-primary py-3 font-label text-label-lg text-on-primary transition-[background-color,transform] duration-state-change hover:bg-primary-hover active:scale-[0.99]">
                  {demoBusy ? "Sending…" : "Request Free Walkthrough"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
