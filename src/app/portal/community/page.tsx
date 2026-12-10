import { notFound } from "next/navigation";
import { Card, Icon } from "@/components/app/ui";
import { COMMUNITY_LAUNCHED } from "@/lib/feature-flags";
import CommunityChannel from "@/components/community/community-channel";
import { currentUser } from "@/lib/auth/session";
import { patientCommunity } from "@/lib/community";
import { portalFor } from "@/lib/portal-data";

export const metadata = { title: "Community | Patient portal" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default async function PortalCommunityPage() {
  if (!COMMUNITY_LAUNCHED) notFound();
  const user = await currentUser();
  const view = user ? await portalFor(user.id) : null;
  if (!view) return null;
  const community = await patientCommunity(view.patient.id);
  if (!community) return null;

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div>
        <p className="font-label text-label-md uppercase tracking-wider text-on-surface-variant">Community</p>
        <h1 className="mt-1 font-headline text-headline-md text-on-surface">{community.clinicName}</h1>
        <p className="mt-1 font-body text-body-md text-on-surface-variant">Read the clinic&apos;s updates here. You cannot post or message anyone.</p>
      </div>

      {!community.member ? (
        <Card>
          <div className="flex flex-col items-center gap-gutter-sm p-gutter-xl text-center">
            <Icon name="forum" className="text-display-md text-on-surface-variant" />
            <p className="font-title text-title-md text-on-surface">You join when you book</p>
            <p className="font-body text-body-md text-on-surface-variant">
              Once you have an appointment with {community.clinicName}, you are added to its community and see its updates here.
            </p>
          </div>
        </Card>
      ) : (
        <CommunityChannel
          title="community"
          subtitle={community.clinicName}
          posts={community.posts.map((p) => ({ ...p, mine: false, canDelete: false }))}
          canPost={false}
          footnote="Only your clinic can post here. You cannot reply or message other patients."
        />
      )}
    </div>
  );
}
