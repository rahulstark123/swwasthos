import ReportsView from "@/components/app/reports-view";
import { PageHeader } from "@/components/app/ui";

export const metadata = { title: "Reports | Swwasth OS" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default function ReportsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Clinic performance"
        title="Reports"
        description="Patient volume, revenue, attendance and diagnoses, compared with the previous period."
      />
      <ReportsView />
    </>
  );
}
