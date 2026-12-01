import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import AppShell from "@/components/app/app-shell";
import { WorkspaceProvider } from "@/components/app/workspace-context";
import { currentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getWorkspaceForUser } from "@/lib/workspace-data";

/**
 * Clinic pages need a signed-in team member whose clinic setup is finished.
 * Anyone else is sent to the step they still need. Rendered inside Suspense by the layout.
 *
 * The clinic's data (name, branches, menu, plan) is loaded here on the server, in the same request as the
 * page, and handed to the browser with the first HTML. The page does not wait for a second request.
 */
export default async function ClinicGate({ children }: { children: ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login");

  const [membership, workspace] = await Promise.all([
    db.membership.findFirst({ where: { profileId: user.id }, select: { onboardedAt: true } }),
    getWorkspaceForUser(user.id),
  ]);
  if (!membership) redirect("/portal");
  if (!membership.onboardedAt) redirect("/onboarding");

  return (
    <WorkspaceProvider initial={workspace}>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
