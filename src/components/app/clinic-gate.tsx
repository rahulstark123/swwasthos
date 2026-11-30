import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import AppShell from "@/components/app/app-shell";
import { WorkspaceProvider } from "@/components/app/workspace-context";
import { currentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

/**
 * Clinic pages need a signed-in team member whose clinic setup is finished.
 * Anyone else is sent to the step they still need. The clinic data is loaded in the browser by the
 * provider, from /api/workspace. Rendered inside Suspense by the layout.
 */
export default async function ClinicGate({ children }: { children: ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login");

  const membership = await db.membership.findFirst({ where: { profileId: user.id }, select: { onboardedAt: true } });
  if (!membership) redirect("/portal");
  if (!membership.onboardedAt) redirect("/onboarding");

  return (
    <WorkspaceProvider>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
