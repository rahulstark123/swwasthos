import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { signOut } from "../actions";
import { Icon } from "@/components/app/ui";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const NAV = [
  { href: "/adminpanel/overview", label: "Overview", icon: "monitoring" },
  { href: "/adminpanel/workspaces", label: "Clinics", icon: "apartment" },
  { href: "/adminpanel/subscriptions", label: "Subscriptions", icon: "credit_card" },
  { href: "/adminpanel/tickets", label: "Support tickets", icon: "support_agent" },
  { href: "/adminpanel/demo-requests", label: "Demo requests", icon: "event_available" },
];

export default function AdminConsoleLayout({ children }: { children: ReactNode }) {
  // Every page under this layout is protected here, and each server action checks again.
  return (
    <Suspense fallback={null}>
      <AdminFrame>{children}</AdminFrame>
    </Suspense>
  );
}

async function AdminFrame({ children }: { children: ReactNode }) {
  await requireAdmin();

  return (
    <div className="flex min-h-dvh bg-background">
      <aside className="sticky top-0 flex h-dvh w-60 shrink-0 flex-col border-r border-outline-variant bg-surface-container-low">
        <div className="flex items-center gap-gutter-sm px-gutter-md py-gutter-md">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary font-label text-label-md text-on-primary">SO</span>
          <div className="min-w-0">
            <p className="font-headline text-title-sm text-on-surface">Admin</p>
            <p className="font-label text-label-sm text-on-surface-variant">Swwasth OS</p>
          </div>
        </div>

        <nav aria-label="Admin sections" className="flex flex-col gap-1 px-gutter-sm">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-gutter-sm rounded-md px-3 py-2 font-label text-label-lg text-on-surface-variant transition hover:bg-surface hover:text-on-surface"
            >
              <Icon name={item.icon} className="text-title-md" />
              {item.label}
            </Link>
          ))}
        </nav>

        <form action={signOut} className="mt-auto border-t border-outline-variant p-gutter-sm">
          <button
            type="submit"
            className="flex w-full items-center gap-gutter-sm rounded-md px-3 py-2 font-label text-label-lg text-on-surface-variant transition hover:bg-surface hover:text-on-surface"
          >
            <Icon name="logout" className="text-title-md" />
            Sign out
          </button>
        </form>
      </aside>

      <div className="min-w-0 flex-1 px-gutter-xl py-gutter-xl">{children}</div>
    </div>
  );
}
