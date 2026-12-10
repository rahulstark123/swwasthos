"use client";

import BrandMark, { BRAND_WORDMARK } from "@/components/brand/brand-mark";
import Link from "next/link";
import { COMMUNITY_LAUNCHED } from "@/lib/feature-flags";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Avatar, Icon } from "@/components/app/ui";
import ClockTimezone from "@/components/app/clock-timezone";
import { SignOutButton } from "@/components/app/account-menu";
import RecordSwitcher from "./record-switcher";

/** Who is signed in, from the server. mrn, clinicName and bookingSlug are empty until the login is linked. */
export type PortalWho = { name: string; mrn: string | null; clinicName: string | null; bookingSlug: string | null };

// Same layout as the clinic workspace (sidebar + top bar), with patient-only navigation.
const nav: { href: string; label: string; short: string; icon: string }[] = [
  { href: "/portal", label: "Home", short: "Home", icon: "home" },
  { href: "/portal/find-doctor", label: "Find a doctor", short: "Find", icon: "search" },
  { href: "/portal/appointments", label: "Appointments", short: "Visits", icon: "event_available" },
  ...(COMMUNITY_LAUNCHED ? [{ href: "/portal/community", label: "Community", short: "Community", icon: "forum" }] : []),
  { href: "/portal/prescriptions", label: "Prescriptions", short: "Medicines", icon: "prescriptions" },
  { href: "/portal/health", label: "Health record", short: "Health", icon: "monitor_heart" },
  { href: "/portal/tools", label: "My tools", short: "Tools", icon: "apps" },
  { href: "/portal/bills", label: "Bills", short: "Bills", icon: "receipt_long" },
];

export default function PortalShell({
  children,
  who,
  records,
  activeId,
}: {
  children: ReactNode;
  who: PortalWho;
  records: { patientId: string; clinicName: string }[];
  activeId: string | null;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/portal" ? pathname === "/portal" : pathname === href || pathname.startsWith(`${href}/`));

  const sidebar = (
    <div className="flex h-full flex-col gap-gutter-lg">
      <Link href="/portal" className="flex items-center gap-gutter-sm px-gutter-md pt-gutter-sm" onClick={() => setOpen(false)}>
        <BrandMark size={32} />
        <span className="whitespace-nowrap font-headline text-title-md text-on-surface">{BRAND_WORDMARK}</span>
      </Link>

      {records.length > 0 && <RecordSwitcher records={records} activeId={activeId} />}

      <nav aria-label="Patient portal" className="flex flex-col gap-1 px-gutter-sm">
        {nav.map((n) => {
          const active = isActive(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              onClick={() => setOpen(false)}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-gutter-md rounded-sm px-gutter-md py-2.5 font-label text-label-lg transition-colors duration-state-change ${
                active ? "bg-soft-mint text-on-soft-mint" : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
              }`}
            >
              <Icon name={n.icon} className="text-title-lg" />
              {n.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex items-center gap-gutter-md border-t border-outline-variant px-gutter-md pt-gutter-md">
        <Avatar name={who.name} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-label text-label-lg text-on-surface">{who.name}</p>
          <p className="truncate font-body text-body-sm text-on-surface-variant">{who.mrn ? `Patient · ${who.mrn}` : "Patient"}</p>
        </div>
        <SignOutButton to="/login?as=patient" />
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-outline-variant bg-surface py-gutter-lg lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button type="button" aria-label="Close navigation" onClick={() => setOpen(false)} className="absolute inset-0 bg-on-surface/50" />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85%] bg-surface py-gutter-lg shadow-xl">{sidebar}</div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-gutter-md border-b border-outline-variant bg-surface px-gutter-md md:px-page-margin">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              aria-label={"Open navigation"}
              aria-expanded={open}
              onClick={() => setOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-outline-variant bg-surface text-on-surface lg:hidden"
            >
              <Icon name="menu" className="text-title-lg" />
            </button>
            <ClockTimezone />
          </div>
          <div className="flex items-center gap-gutter-sm">
            {who.bookingSlug && (
              <Link
                href={`/book/${who.bookingSlug}`}
                className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-sm bg-primary px-gutter-md font-label text-label-lg text-on-primary hover:bg-primary-hover"
              >
                <Icon name="add" className="text-title-md" />
                <span className="hidden lg:inline">{"Book appointment"}</span>
                <span className="sr-only lg:hidden">{"Book appointment"}</span>
              </Link>
            )}
          </div>
        </header>

        <main id="main" className="flex-1 px-gutter-md py-gutter-xl pb-28 md:px-page-margin lg:pb-gutter-xl">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-gutter-xl">
            {children}
          </div>
        </main>

        {/* Mobile bottom navigation */}
        <nav aria-label="Patient portal shortcuts" className="fixed inset-x-0 bottom-0 z-40 border-t border-outline-variant bg-surface lg:hidden">
          <ul className="grid" style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
            {nav.map((n) => {
              const active = isActive(n.href);
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex flex-col items-center gap-0.5 py-2.5 font-label text-label-md ${active ? "text-primary" : "text-on-surface-variant"}`}
                  >
                    <Icon name={n.icon} className="text-title-lg" />
                    {n.short}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}
