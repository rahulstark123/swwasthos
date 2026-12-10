import { notFound } from "next/navigation";
import { Card, PageHeader } from "@/components/app/ui";
import { COMMUNITY_LAUNCHED } from "@/lib/feature-flags";
import CommunityView from "@/components/app/community/community-view";
import { currentUser } from "@/lib/auth/session";
import { staffCommunity } from "@/lib/community";
import { viewerFor } from "@/lib/staff-data";

export const metadata = { title: "Community" };

// Shows the signed-in user's own clinic, so it is rendered per request.
export const instant = false;

export default async function CommunityPage() {
  if (!COMMUNITY_LAUNCHED) notFound();
  const user = await currentUser();
  const viewer = user ? await viewerFor(user.id) : null;
  const community = viewer ? await staffCommunity(viewer.workspaceId, viewer) : null;

  return (
    <>
      <PageHeader
        eyebrow="Patients"
        title="Community"
        description="Share updates with the patients who have booked with your clinic. Patients can read them, but cannot post or message each other."
      />
      {community ? (
        <CommunityView initial={community} />
      ) : (
        <Card>
          <p className="p-gutter-xl text-center font-body text-body-md text-on-surface-variant">
            You do not have access to the community. Ask an owner or administrator for the Community permission.
          </p>
        </Card>
      )}
    </>
  );
}
