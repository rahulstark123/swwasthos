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
        description="Check in today's booked visits, add patients from your list, and move them from waiting to consultation to completed."
      />
      <OutletQueue />
    </>
  );
}
