"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import SideNavLayout, { type SideNavItem } from "../side-nav-layout";

export const settingsNav = [
  { href: "/settings/profile", label: "Profile", icon: "person", group: "You" },
  { href: "/settings/notifications", label: "Notifications", icon: "notifications", group: "You" },
  { href: "/settings/integrations", label: "Integrations & Payments", icon: "link", group: "You" },
  { href: "/settings/clinic", label: "Clinic", icon: "local_hospital", group: "Clinic" },
  { href: "/settings/outlets", label: "Outlets", icon: "storefront", group: "Clinic" },
  { href: "/staff", label: "Team and roles", icon: "badge", group: "Clinic" },
  { href: "/settings/plan", label: "Plan and billing", icon: "credit_card", group: "Clinic" },
  { href: "/settings/data", label: "Data and privacy", icon: "shield", group: "Clinic" },
];

export default function SettingsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const items: SideNavItem[] = settingsNav.map((n) => ({
    id: n.href,
    label: n.label,
    icon: n.icon,
    group: n.group,
    href: n.href,
    active: pathname === n.href,
    external: n.href === "/staff",
  }));

  return (
    <SideNavLayout
      eyebrow="Settings"
      title="Settings"
      description="Manage your profile, your clinic, its outlets, your plan and how data is handled."
      label="Settings"
      items={items}
    >
      {children}
    </SideNavLayout>
  );
}
