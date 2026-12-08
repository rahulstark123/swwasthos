import { PageHeader } from "@/components/app/ui";
import WhatsNewTable from "@/components/app/help/whats-new-table";

export const metadata = { title: "What's new" };

export default function WhatsNewPage() {
  return (
    <>
      <PageHeader eyebrow="Help" title="What's new" description="The latest changes to Swwasth OS, newest first." />
      <WhatsNewTable />
    </>
  );
}
