import { ArrowRight, ArrowUpRight, Download, MapPin, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import BrandMark from "@/components/brand/brand-mark";
import { Reveal } from "@/components/site/reveal";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { DEMO_HREF } from "@/components/site/site-links";
import { brandButton, buttonArrow, eyebrow, outlineButton, sectionTitle, whiteButton } from "@/components/site/styles";
import { cn } from "@/lib/cn";
import { PARENT_NAME, PARENT_URL } from "@/lib/site";
import { ContactSection } from "./contact-section";
import { DoctorCarousel } from "./doctor-carousel";
import { FaqConversation } from "./faq-conversation";
import { FeatureIndex } from "./feature-index";
import { Hero } from "./hero";
import { changes } from "./landing-data";
import { Pricing } from "./pricing";
import { SpecialtyExplorer } from "./specialty-explorer";

/**
 * The landing page. Its structure and look follow the Rasim Labs site (the parent company):
 * a light serif for headlines, cobalt as the brand colour, sand as the one accent, and a few full-colour bands.
 */
export default function LandingPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Hero />
        <Features />
        <TwoViews />
        <SpecialtyExplorer />
        <StatementBand />
        <WhatChanges />
        <GetStarted />
        <ForDoctors />
        <Pricing />
        <Parent />
        <Faq />
        <CtaBanner />
        <ContactSection />
      </main>
      <SiteFooter />
    </>
  );
}

function Features() {
  return (
    <section id="features" className="pt-28 sm:pt-36">
      <Reveal className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-2 lg:items-end lg:gap-16">
        <div>
          <p className={eyebrow}>Features</p>
          <h2 className={sectionTitle}>Everything your clinic needs, in one place.</h2>
        </div>
        <p className="text-pretty text-lg leading-relaxed text-muted-foreground">Each part does one everyday job, and they all share the same patient record.</p>
      </Reveal>
      <FeatureIndex />
    </section>
  );
}

const VIEWS = [
  {
    label: "For doctors and staff",
    text: "Run the whole day from one workspace.",
    points: [
      "Live patient queue and appointments",
      "Patient records, consultations and allergy alerts",
      "Digital prescriptions the doctor reviews and signs",
      "Billing, reports and role-based access",
    ],
    href: "/login",
    cta: "Staff login",
  },
  {
    label: "For patients",
    text: "See your own care, clearly.",
    points: ["Upcoming appointments", "Prescriptions your doctor has signed", "Bills and payments", "Reminders for follow-up visits"],
    href: "/login?as=patient",
    cta: "Patient login",
  },
];

const VALUES = [
  { icon: Users, title: "Unlimited doctors", text: "Add every doctor on any plan, each with their own schedule and queue." },
  { icon: ShieldCheck, title: "Access by role", text: "Each person sees only what their job needs." },
  { icon: MapPin, title: "Every location together", text: "Run more than one branch and compare them side by side." },
  { icon: Download, title: "Your data is yours", text: "Export it at any time, on every plan." },
];

function TwoViews() {
  return (
    <section id="two-views" aria-labelledby="two-views-title" className="bg-muted/50 py-28 sm:py-36">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-start justify-between gap-8">
          <Reveal className="max-w-3xl">
            <p className={eyebrow}>One platform, two views</p>
            <h2 id="two-views-title" className={sectionTitle}>
              Built for your care team. Clear for your patients.
            </h2>
          </Reveal>
          <Reveal delay={0.1} className="hidden shrink-0 md:block">
            <BrandMark size={128} />
          </Reveal>
        </div>

        <div className="mt-14 grid gap-14 md:grid-cols-2 md:gap-20">
          {VIEWS.map((view, index) => (
            <Reveal key={view.label} delay={index * 0.08} className="flex flex-col items-start">
              <h3 className="font-mono text-sm uppercase tracking-widest text-muted-foreground">{view.label}</h3>
              <p className="mt-5 text-2xl leading-snug text-foreground sm:text-4xl sm:leading-tight">{view.text}</p>
              <ul className="mb-8 mt-8 w-full border-b border-border">
                {view.points.map((point) => (
                  <li key={point} className="border-t border-border py-3 text-muted-foreground">
                    {point}
                  </li>
                ))}
              </ul>
              <Link href={view.href} className={cn(index === 0 ? brandButton : outlineButton, "mt-auto h-12 px-6 text-sm")}>
                {view.cta}
                <ArrowRight aria-hidden="true" className={buttonArrow} />
              </Link>
            </Reveal>
          ))}
        </div>

        <ul className="mt-24 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {VALUES.map((value) => (
            <li key={value.title} className="rounded-2xl border border-border bg-card p-7 shadow-sm">
              <span className="flex size-11 items-center justify-center rounded-lg bg-brand/10 text-brand">
                <value.icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-6 font-semibold text-foreground">{value.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{value.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** A full-colour band between sections, so the page has a bold moment and not only cobalt and grey. */
function StatementBand() {
  return (
    <section className="bg-sand-400 text-cobalt-950">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-24 sm:px-6 sm:py-32 lg:grid-cols-5 lg:gap-16">
        <Reveal className="lg:col-span-3">
          <p className="font-mono text-sm uppercase tracking-widest">Our promise</p>
          <h2 className="mt-5 text-balance font-display text-5xl font-light leading-[1.05] tracking-[-0.01em] sm:text-7xl">
            Less time on paperwork. More time with patients.
          </h2>
        </Reveal>
        <Reveal delay={0.1} className="flex items-end lg:col-span-2 lg:border-l lg:border-cobalt-950/20 lg:pl-12">
          <p className="text-pretty text-lg leading-relaxed sm:text-xl">
            Your team deserves better than registers and spreadsheets: software that is simple, secure and priced for your size.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

function WhatChanges() {
  return (
    <section id="problem-solution" className="py-28 sm:py-36">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal className="max-w-3xl">
          <p className={eyebrow}>What changes</p>
          <h2 className={sectionTitle}>From registers and spreadsheets to one app.</h2>
        </Reveal>
        <ul className="mt-16 divide-y divide-border border-y border-border">
          {changes.map((change) => (
            <li key={change.after}>
              <Reveal className="grid gap-2 py-8 sm:py-10 md:grid-cols-[1fr_1.4fr] md:gap-16">
                <p className="text-lg text-muted-foreground">
                  <span className="sr-only">Before: </span>
                  <span className="line-through decoration-sand-400 decoration-2">{change.before}</span>
                </p>
                <div>
                  <h3 className="font-display text-3xl font-light leading-tight tracking-[-0.01em] text-foreground sm:text-4xl">{change.after}</h3>
                  <p className="mt-3 text-pretty leading-relaxed text-muted-foreground sm:text-lg">{change.text}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const START_STEPS = [
  { title: "Create your account", text: "Sign up with an email address or a phone number." },
  { title: "Add your clinic", text: "Enter its name, address and working hours." },
  { title: "Bring in your team", text: "Add doctors and staff, and choose what each person can do." },
  { title: "Open the queue", text: "Check in your first patient and start the day." },
];

function GetStarted() {
  return (
    <section id="get-started" className="bg-muted/50 py-28 sm:py-36">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <p className={eyebrow}>Getting started</p>
          <h2 className={sectionTitle}>Four steps to your first patient</h2>
          <p className="mt-5 text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
            You can set it up yourself, or ask us to do it with you.
          </p>
        </Reveal>

        <div className="relative mt-16">
          {/* Timeline line: vertical on phones, horizontal on wider screens. */}
          <div aria-hidden="true" className="absolute bottom-0 left-6 top-0 w-px bg-border md:bottom-auto md:left-[12.5%] md:top-6 md:h-px md:w-[75%]" />
          <ol className="relative grid gap-10 md:grid-cols-4 md:gap-6">
            {START_STEPS.map((step, index) => (
              <li key={step.title}>
                <Reveal delay={index * 0.08} className="relative flex gap-5 md:flex-col md:items-center md:text-center">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-full border-4 border-background bg-brand text-sm font-semibold text-brand-foreground shadow-md">
                    {index + 1}
                  </span>
                  <div className="space-y-2 md:mt-6">
                    <h3 className="text-lg font-semibold text-foreground">{step.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{step.text}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

function ForDoctors() {
  return (
    <section id="for-doctors" className="bg-aurora-band overflow-hidden py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-2 lg:items-end lg:gap-16">
          <Reveal>
            <p className={eyebrow}>For doctors</p>
            <h2 className={sectionTitle}>Are you a doctor? Make your day easier.</h2>
          </Reveal>
          <Reveal delay={0.08} className="flex flex-col items-start gap-6">
            <p className="text-pretty text-lg leading-relaxed text-foreground/80">Set up your profile once, and spend the day on your patients.</p>
            <Link href="/signup" className={cn(brandButton, "h-12 px-6 text-sm")}>
              Enrol as a doctor
              <ArrowRight aria-hidden="true" className={buttonArrow} />
            </Link>
          </Reveal>
        </div>
      </div>
      <DoctorCarousel />
    </section>
  );
}

/** Who is behind the product: the parent company, on its dark blueprint background. */
function Parent() {
  return (
    <section aria-labelledby="parent-title" className="relative overflow-hidden bg-[#0b1230] py-24 text-white sm:py-32">
      <div aria-hidden="true" className="name-blueprint pointer-events-none absolute inset-0" />
      <Reveal className="relative mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:items-end lg:gap-16">
        <div>
          <p className="font-mono text-sm uppercase tracking-widest text-cobalt-300">An initiative by</p>
          <h2 id="parent-title" className="mt-6 flex items-center gap-5 font-display text-6xl font-light leading-none tracking-[-0.03em] sm:text-8xl">
            <BrandMark size={84} className="w-14 invert sm:w-21" />
            {PARENT_NAME}
          </h2>
        </div>
        <div>
          <p className="text-pretty text-lg leading-relaxed text-white/75">
            {PARENT_NAME} makes simple, honest software for everyday work. Health is its product for clinics and hospitals.
          </p>
          <a href={PARENT_URL} target="_blank" rel="noopener noreferrer" className={cn(whiteButton, "mt-8 h-12 px-6 text-sm")}>
            Visit {PARENT_NAME}
            <span className="sr-only"> (opens in a new tab)</span>
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </a>
        </div>
      </Reveal>
    </section>
  );
}

function Faq() {
  return (
    <section id="faq" className="overflow-hidden bg-muted/50 py-28 sm:py-36">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal>
          <p className={eyebrow}>FAQ</p>
          <h2 className={sectionTitle}>Go on, ask us.</h2>
        </Reveal>
        <Reveal delay={0.08} className="mt-12 lg:mt-16">
          <FaqConversation />
        </Reveal>
      </div>
    </section>
  );
}

/** Closing band in deep cobalt, the same in light and dark mode. */
function CtaBanner() {
  return (
    <section className="relative overflow-hidden bg-cobalt-900 text-white">
      <div aria-hidden="true" className="cta-glow pointer-events-none absolute inset-0" />
      <Reveal className="relative mx-auto flex max-w-6xl flex-col items-center gap-7 px-4 py-24 text-center sm:px-6 sm:py-32">
        <h2 className="text-balance font-display text-4xl font-light tracking-[-0.02em] sm:text-6xl">Start with your next patient.</h2>
        <p className="max-w-xl text-pretty text-base leading-relaxed text-cobalt-50/80 sm:text-lg">
          Try every feature free for 7 days, or let us show you around first.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href="/signup" className={cn(whiteButton, "h-12 px-7 shadow-xl shadow-black/20")}>
            Start free trial
            <ArrowRight aria-hidden="true" className={buttonArrow} />
          </Link>
          <Link
            href={DEMO_HREF}
            className="inline-flex h-12 items-center justify-center rounded-full border border-white/30 px-7 font-medium outline-none transition-colors hover:bg-white/10 focus-visible:ring-[3px] focus-visible:ring-white/70"
          >
            Book a demo
          </Link>
        </div>
      </Reveal>
    </section>
  );
}
