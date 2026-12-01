"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon, PageHeader } from "../ui";

export const settingsNav = [
  { href: "/settings/profile", label: "Profile", icon: "person", group: "You" },
  { href: "/settings/notifications", label: "Notifications", icon: "notifications", group: "You" },
  { href: "/settings/integrations", label: "Integrations", icon: "link", group: "You" },
  { href: "/settings/clinic", label: "Clinic", icon: "local_hospital", group: "Clinic" },
  { href: "/settings/outlets", label: "Outlets", icon: "storefront", group: "Clinic" },
  { href: "/staff", label: "Team and roles", icon: "badge", group: "Clinic" },
  { href: "/settings/plan", label: "Plan and billing", icon: "credit_card", group: "Clinic" },
  { href: "/settings/data", label: "Data and privacy", icon: "shield", group: "Clinic" },
];

export default function SettingsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const groups = ["You", "Clinic"];

  return (
    <>
      <PageHeader eyebrow="Settings" title="Settings" description="Manage your profile, your clinic, its outlets, your plan and how data is handled." />
      <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-[220px_1fr]">
        {/* Desktop sub-navigation */}
        <nav aria-label="Settings" className="hidden flex-col gap-gutter-md lg:sticky lg:top-24 lg:flex">
          {groups.map((g) => (
            <div key={g} className="flex flex-col gap-1">
              <p className="px-gutter-md font-label text-label-sm uppercase tracking-wider text-on-surface-variant">{g}</p>
              {settingsNav
                .filter((n) => n.group === g)
                .map((n) => {
                  const active = pathname === n.href;
                  return (
                    <Link
                      key={n.href}
                      href={n.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-gutter-sm rounded-sm px-gutter-md py-2 font-label text-label-lg transition-colors duration-state-change ${
                        active ? "bg-soft-mint text-on-soft-mint" : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                      }`}
                    >
                      <Icon name={n.icon} className="text-title-md" />
                      {n.label}
                      {n.href === "/staff" && <Icon name="arrow_outward" className="ml-auto text-title-md" />}
                    </Link>
                  );
                })}
            </div>
          ))}
        </nav>

        {/* Phone and tablet: scrolling tabs */}
        <nav aria-label="Settings" className="-mx-gutter-md flex gap-1 overflow-x-auto px-gutter-md lg:hidden">
          {settingsNav.map((n) => {
            const active = pathname === n.href;
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-gutter-md py-1.5 font-label text-label-lg ${
                  active ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant"
                }`}
              >
                <Icon name={n.icon} className="text-title-md" />
                {n.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex min-w-0 flex-col gap-gutter-lg">{children}</div>
      </div>
    </>
  );
}
