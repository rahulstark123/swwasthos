"use client";

import { SiteLogo } from "@/components/site/site-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Avatar, Icon } from "./ui";
import ClockTimezone from "./clock-timezone";
import RasimLabsCredit from "@/components/brand/rasim-labs-credit";
import { SignOutButton } from "./account-menu";
import OutletSwitcher from "./outlet-switcher";
import GlobalSearch from "./global-search";
import NotificationBell from "./notification-bell";
import AssistantButton from "./assistant-button";
import DoctorTools from "./doctor-tools";
import { PageSkeleton, Skeleton, SkeletonNav } from "./skeleton";
import { useDateFormatter, useWorkspace } from "./workspace-context";
import { MOBILE_NAV_HREFS } from "@/lib/workspace-types";
import OfflineBanner from "./offline-banner";
import { COMMUNITY_LAUNCHED } from "@/lib/feature-flags";
import HelpMenu from "./help-menu";

type NavItem = { href: string; label: string; icon: string; soon?: boolean };

const nav: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/queue", label: "Queue", icon: "confirmation_number" },
  { href: "/appointments", label: "Appointments", icon: "calendar_month" },
  { href: "/patients", label: "Patients", icon: "group" },
  ...(COMMUNITY_LAUNCHED ? [{ href: "/community", label: "Community", icon: "forum" }] : []),
  { href: "/billing", label: "Billing", icon: "receipt_long" },
  { href: "/reports", label: "Reports", icon: "bar_chart" },
  { href: "/staff", label: "Staff", icon: "badge" },
  { href: "/settings", label: "Settings", icon: "settings" },
];

function NavLink({ item, active, onNavigate }: { item: NavItem; active: boolean; onNavigate?: () => void }) {
  const base = "flex items-center gap-gutter-md rounded-sm px-gutter-md py-2.5 font-label text-label-lg transition-[background-color,color] duration-state-change";
  if (item.soon) {
    return (
      <span aria-disabled="true" className={`${base} cursor-not-allowed text-on-surface-variant/70`}>
        <Icon name={item.icon} className="text-title-lg" />
        <span className="flex-1">{item.label}</span>
        <span className="rounded-full bg-surface-container-high px-2 py-0.5 text-label-sm text-on-surface-variant">Soon</span>
      </span>
    );
  }
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={`${base} ${active ? "bg-soft-mint text-on-soft-mint" : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"}`}
    >
      <Icon name={item.icon} className="text-title-lg" filled={active} />
      {item.label}
    </Link>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  // Escape closes the mobile navigation drawer.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // The menu comes from the signed-in person's role (see /api/workspace). Skeletons show until it loads.
  const { load, reload } = useWorkspace();
  const fmtDate = useDateFormatter();
  const ready = load.status === "ready" ? load.data : null;
  const visibleNav = ready ? nav.filter((item) => ready.nav.includes(item.href)) : [];
  const visibleMobile = ready ? nav.filter((item) => MOBILE_NAV_HREFS.includes(item.href) && ready.nav.includes(item.href)) : [];

  const sidebar = (
    <div className="flex h-full flex-col gap-gutter-lg">
      <Link href="/dashboard" className="flex items-center gap-gutter-sm px-gutter-md pt-gutter-sm">
        <SiteLogo />
      </Link>

      {ready ? (
        <p className="truncate px-gutter-md font-label text-label-md text-on-surface-variant" title={ready.workspace.name}>
          {ready.workspace.name}
        </p>
      ) : (
        <div className="px-gutter-md">
          <Skeleton className="h-4 w-40" />
        </div>
      )}

      {ready ? <OutletSwitcher onSwitched={() => setOpen(false)} /> : <Skeleton className="mx-gutter-md h-[60px] rounded-md" />}

      <nav aria-label="Main" aria-busy={!ready} className="flex flex-col gap-1 px-gutter-sm">
        {!ready && <SkeletonNav />}
        {visibleNav.map((item) => (
          <NavLink key={item.href} item={item} active={isActive(item.href)} onNavigate={() => setOpen(false)} />
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-gutter-sm border-t border-outline-variant px-gutter-md pt-gutter-md">
        {ready && (
          <Link
            href="/settings/plan"
            className="flex flex-col gap-0.5 rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-2 hover:border-outline"
          >
            <span className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">Your plan</span>
            <span className="font-label text-label-lg text-on-surface">{ready.access.label}</span>
            <span className="font-body text-body-sm text-on-surface-variant">
              {ready.access.state === "trial" && ready.access.daysLeft !== null
                ? `${ready.access.daysLeft} ${ready.access.daysLeft === 1 ? "day" : "days"} left · no limits`
                : ready.access.state === "paid" && ready.access.endsOn
                  ? `Runs until ${fmtDate(ready.access.endsOn)}`
                  : "Upgrade for more patients and features"}
            </span>
          </Link>
        )}
        {load.status === "error" && (
          <p role="alert" className="font-body text-body-sm text-error">
            {load.message}{" "}
            <button type="button" onClick={reload} className="underline underline-offset-4">
              Retry
            </button>
          </p>
        )}
        <div className="flex items-center gap-gutter-md">
          {ready ? <Avatar name={ready.profile.name} size="sm" /> : <Skeleton className="h-8 w-8 shrink-0 rounded-full" />}
          <div className="min-w-0 flex-1">
            {ready ? (
              <>
                <p className="truncate font-label text-label-lg text-on-surface">{ready.profile.name}</p>
                <p className="truncate font-body text-body-sm text-on-surface-variant">
                  {ready.profile.roleLabel}
                </p>
              </>
            ) : (
              <div aria-hidden="true" className="flex flex-col gap-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
            )}
          </div>
          <ThemeToggle className="size-9 sm:hidden" />
          <SignOutButton to="/login" />
        </div>
      </div>
      <RasimLabsCredit />
    </div>
  );

  // The page area: the real page once the clinic has loaded, a skeleton while it loads, a message if it fails.
  let content: ReactNode;
  if (ready) content = children;
  else if (load.status === "error") {
    content = (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-md border border-outline-variant bg-surface p-gutter-lg">
        <p className="font-title text-title-md text-on-surface">We could not load your clinic.</p>
        <p className="font-body text-body-md text-on-surface-variant">{load.message}</p>
        <button type="button" onClick={reload} className="rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
          Try again
        </button>
      </div>
    );
  } else content = <PageSkeleton />;

  return (
    <div className="flex min-h-screen bg-background">
      <OfflineBanner />
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-outline-variant bg-surface py-gutter-lg lg:block">
        {sidebar}
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button type="button" aria-label="Close navigation" onClick={() => setOpen(false)} className="absolute inset-0 bg-on-surface/50" />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85%] bg-surface py-gutter-lg shadow-xl">{sidebar}</div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-gutter-md border-b border-outline-variant bg-surface/90 px-gutter-md backdrop-blur-md md:px-page-margin">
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
            {/* The clock and time-zone picker take too much room on phones; the dashboard greeting covers that. */}
            <div className="hidden sm:block">
              <ClockTimezone />
            </div>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <ThemeToggle className="size-10 max-sm:hidden" />
            <HelpMenu />
            <NotificationBell />
            <GlobalSearch />
            {ready && <AssistantButton />}
            <Link
              href="/patients"
              aria-label="Add new patient"
              className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-primary px-gutter-md font-label text-label-lg text-on-primary hover:bg-primary-hover"
            >
              <Icon name="add" className="text-title-md" />
              <span className="hidden lg:inline">{"New patient"}</span>
            </Link>
          </div>
        </header>

        {/* Right padding keeps page content clear of the fixed "Tools" tab on the right edge. */}
        <main id="main" className="flex-1 px-gutter-md py-gutter-xl pb-28 pe-14 md:px-page-margin md:pe-16 lg:pb-gutter-xl">
          {/* Keyed by route so each page eases in when the person moves to it. */}
          <div key={pathname} className="page-enter mx-auto flex max-w-[1200px] min-w-0 flex-col gap-gutter-xl">
            {content}
          </div>
        </main>

        {ready && <DoctorTools />}

        {/* Mobile bottom navigation */}
        <nav aria-label="Mobile" aria-busy={!ready} className="fixed inset-x-0 bottom-0 z-40 border-t border-outline-variant bg-surface lg:hidden">
          {ready ? (
            <ul className="grid" style={{ gridTemplateColumns: `repeat(${Math.max(visibleMobile.length, 1)}, minmax(0, 1fr))` }}>
              {visibleMobile.map((item) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex flex-col items-center gap-0.5 py-2.5 font-label text-label-md ${active ? "text-primary" : "text-on-surface-variant"}`}
                    >
                      <Icon name={item.icon} className={`text-title-lg ${active ? "text-primary" : ""}`} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div aria-hidden="true" className="grid grid-cols-5 gap-2 px-gutter-md py-3">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="flex flex-col items-center gap-1.5">
                  <Skeleton className="h-5 w-5 rounded-full" />
                  <Skeleton className="h-2.5 w-10" />
                </div>
              ))}
            </div>
          )}
        </nav>
      </div>
    </div>
  );
}
