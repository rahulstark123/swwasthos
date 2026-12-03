"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, PageHeader } from "./ui";

export type SideNavItem = {
  id: string;
  label: string;
  icon: string;
  /** Items with the same group sit under one heading. */
  group?: string;
  /** With href the item is a link. Without it, the item is a button that calls onSelect. */
  href?: string;
  onSelect?: () => void;
  active: boolean;
  /** Shows an arrow: the item opens another part of the app. */
  external?: boolean;
};

type Props = {
  eyebrow: string;
  title: string;
  description: string;
  /** Accessible name for the section navigation. */
  label: string;
  items: SideNavItem[];
  children: ReactNode;
};

const desktopItem = (active: boolean) =>
  `flex w-full items-center gap-gutter-sm rounded-sm px-gutter-md py-2 text-left font-label text-label-lg transition-colors duration-state-change ${
    active ? "bg-soft-mint text-on-soft-mint" : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
  }`;

const tabItem = (active: boolean) =>
  `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-gutter-md py-1.5 font-label text-label-lg ${
    active ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant"
  }`;

function NavEntry({ item, className }: { item: SideNavItem; className: string }) {
  const current = item.active ? "page" : undefined;
  const content = (
    <>
      <Icon name={item.icon} className="text-title-md" />
      {item.label}
      {item.external && <Icon name="arrow_outward" className="ml-auto text-title-md" />}
    </>
  );
  if (item.href) {
    return (
      <Link href={item.href} aria-current={current} className={className}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={item.onSelect} aria-current={current} className={className}>
      {content}
    </button>
  );
}

/**
 * A page with a section list on the left (a column on large screens, scrolling tabs on smaller ones) and the
 * chosen section on the right. Settings and Support both use it, so they look and behave the same.
 */
export default function SideNavLayout({ eyebrow, title, description, label, items, children }: Props) {
  const groups = [...new Set(items.map((item) => item.group ?? ""))];

  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} description={description} />
      <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-[220px_1fr]">
        {/* Desktop sub-navigation */}
        <nav aria-label={label} className="hidden flex-col gap-gutter-md lg:sticky lg:top-24 lg:flex">
          {groups.map((group) => (
            <div key={group || "main"} className="flex flex-col gap-1">
              {group && <p className="px-gutter-md font-label text-label-sm uppercase tracking-wider text-on-surface-variant">{group}</p>}
              {items
                .filter((item) => (item.group ?? "") === group)
                .map((item) => (
                  <NavEntry key={item.id} item={item} className={desktopItem(item.active)} />
                ))}
            </div>
          ))}
        </nav>

        {/* Phone and tablet: scrolling tabs */}
        <nav aria-label={label} className="-mx-gutter-md flex gap-1 overflow-x-auto px-gutter-md lg:hidden">
          {items.map((item) => (
            <NavEntry key={item.id} item={item} className={tabItem(item.active)} />
          ))}
        </nav>

        <div className="flex min-w-0 flex-col gap-gutter-lg">{children}</div>
      </div>
    </>
  );
}
