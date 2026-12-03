import { PageHeader } from "@/components/app/ui";
import { WhatsNewList } from "@/components/app/help/updates-list";

export const metadata = { title: "What's new" };

export default function WhatsNewPage() {
  return (
    <>
      <PageHeader eyebrow="Help" title="What's new" description="The latest changes to Swwasth OS, newest first." />
      <WhatsNewList />
    </>
  );
}
