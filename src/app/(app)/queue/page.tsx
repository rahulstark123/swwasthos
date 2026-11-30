import OutletQueue from "@/components/app/outlet-queue";
import { PageHeader } from "@/components/app/ui";

export const metadata = { title: "Queue | Swwasth OS" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default function QueuePage() {
  return (
    <>
      <PageHeader
        eyebrow="Live OPD"
        title="Patient queue"
        description="Move patients from waiting to consultation to completed. Changes here stay on this screen until the backend is connected."
      />
      <OutletQueue />
    </>
  );
}
