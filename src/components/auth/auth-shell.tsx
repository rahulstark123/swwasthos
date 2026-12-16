import { SiteLogo } from "@/components/site/site-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import BrandCarousel from "./brand-carousel";
import Link from "next/link";
import type { ReactNode } from "react";

function AuthLogo() {
  return (
    <Link href="/" aria-label="Health by Rasim Labs, home" className="inline-flex rounded-md">
      <SiteLogo />
    </Link>
  );
}

const panelSlides = {
  clinic: [
    {
      headline: "Your clinic, organised from the first patient to the follow-up.",
      points: ["Patient queue and appointments in one view", "Digital prescriptions with reusable templates", "Role-based access for every staff member"],
    },
    {
      headline: "One live queue for every doctor and branch.",
      points: ["See who is waiting, in the room, and done", "Switch between branches in one tap", "Each person sees only what their role allows"],
    },
    {
      headline: "Billing and reports without the paperwork.",
      points: ["Invoices, payments and receipts in one place", "Collections and outstanding dues at a glance", "Reports the whole team can read"],
    },
  ],
  patient: [
    {
      headline: "Your health records from your clinic, in one place.",
      points: ["See upcoming appointments", "View prescriptions your doctor has signed", "Check bills and payments"],
    },
    {
      headline: "Book and manage appointments in a few taps.",
      points: ["Choose a doctor, a time and a location", "Reminders before every visit", "Reschedule or cancel without calling"],
    },
    {
      headline: "Know what you owe before you visit.",
      points: ["Bills and payment status at a glance", "Prescriptions your doctor has signed", "Your records stay private to you"],
    },
  ],
} as const;

export type AuthAudience = keyof typeof panelSlides;

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  audience = "clinic",
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
  audience?: AuthAudience;
}) {
  const slides = panelSlides[audience];
  return (
    <div className="flex min-h-screen flex-col bg-background lg:flex-row">
      {/* Brand panel: desktop only. Logo at the top, rotating highlights in the middle, tagline at the bottom. */}
      <aside className="dark relative isolate hidden overflow-hidden bg-cobalt-900 text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[44%] lg:flex-col lg:self-start lg:px-12 lg:py-12">
        {/* The same cobalt light and fine grid as the closing band of the landing page. */}
        <div aria-hidden="true" className="cta-glow pointer-events-none absolute inset-0 -z-10" />
        <AuthLogo />
        <div className="flex flex-1 items-center py-12">
          <BrandCarousel slides={slides} />
        </div>
        <p className="font-body text-body-sm text-white/75">Clinic and hospital software by Rasim Labs.</p>
      </aside>

      {/* Form column */}
      <main id="main" className="relative isolate flex flex-1 flex-col items-center justify-center overflow-hidden px-gutter-md py-section md:px-page-margin">
        <div aria-hidden="true" className="hero-aurora pointer-events-none absolute inset-0 -z-10 opacity-60" />
        <ThemeToggle className="absolute right-4 top-4 size-11" />
        <div className="relative w-full max-w-md">
          <div className="mb-gutter-xl lg:hidden">
            <AuthLogo />
          </div>
          <div className="rise saas-shadow relative overflow-hidden rounded-3xl border border-outline-variant bg-surface p-gutter-lg md:p-gutter-xl">
            <h1 className="font-headline text-headline-md text-on-surface">{title}</h1>
            <p className="mt-2 font-body text-body-md text-on-surface-variant">{subtitle}</p>
            <div className="mt-gutter-lg">{children}</div>
          </div>
          <div className="mt-gutter-lg text-center font-body text-body-md text-on-surface-variant">{footer}</div>
        </div>
      </main>
    </div>
  );
}

export const fieldLabel = "flex flex-col gap-1 font-label text-label-lg text-on-surface";

/** Input styling with an error state. Red border and ring when `invalid`, emerald focus otherwise. */
export function inputClass(invalid: boolean, extra = "") {
  return `w-full rounded-sm border bg-surface px-gutter-md py-3 font-body text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:ring-[3px] ${
    invalid ? "border-error focus:border-error focus:ring-error/20" : "border-outline focus:border-emerald focus:ring-emerald/20"
  } ${extra}`;
}

/** Message under a field. Linked to its input with aria-describedby. */
export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="flex items-start gap-1.5 font-body text-body-sm text-error">
      <span className="material-symbols-outlined text-title-md leading-5" aria-hidden="true">error</span>
      <span>{message}</span>
    </p>
  );
}
export const fieldInput =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-3 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
export const primaryButton =
  "w-full rounded-full bg-primary py-3.5 font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-hover disabled:opacity-60";
/** Sign-in and sign-up submit button: the shared primary button with a soft lift and press feedback. Kept separate so app dialogs are unchanged. */
export const authSubmitButton = `${primaryButton} shadow-[0_10px_24px_-12px_rgba(10,10,10,0.6)] active:scale-[0.99] disabled:active:scale-100`;
