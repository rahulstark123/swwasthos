import type { ReactNode } from "react";
import { Suspense } from "react";
import ClinicGate from "@/components/app/clinic-gate";
import { PageSkeleton } from "@/components/app/skeleton";

// Reads the signed-in user on every request, so it cannot be an instant (prerendered) navigation.
export const instant = false;

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ClinicGate>{children}</ClinicGate>
    </Suspense>
  );
}
