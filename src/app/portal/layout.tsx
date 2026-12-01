import type { ReactNode } from "react";
import { PRIVATE_META } from "@/lib/site";
import { Suspense } from "react";
import PortalGate from "@/components/portal/portal-gate";
import { PageSkeleton } from "@/components/app/skeleton";

// Reads the signed-in user on every request, so it cannot be an instant (prerendered) navigation.
export const instant = false;

// Signed-in areas never appear in search results.
export const metadata = PRIVATE_META;

export default function PortalLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PortalGate>{children}</PortalGate>
    </Suspense>
  );
}
