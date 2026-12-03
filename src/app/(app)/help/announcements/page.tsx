import { PageHeader } from "@/components/app/ui";
import { AnnouncementsList } from "@/components/app/help/updates-list";

export const metadata = { title: "Announcements" };

export default function AnnouncementsPage() {
  return (
    <>
      <PageHeader eyebrow="Help" title="Announcements" description="News from the Swwasth OS team." />
      <AnnouncementsList />
    </>
  );
}
