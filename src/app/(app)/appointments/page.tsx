import AppointmentsView from "@/components/app/appointments/appointments-view";
import { PageHeader } from "@/components/app/ui";

export const metadata = { title: "Appointments | Swwasth OS" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default function AppointmentsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Bookings"
        title="Appointments"
        description="Online and front-desk bookings for in-clinic, video and phone visits. Walk-ins go straight to the queue."
      />
      <AppointmentsView />
    </>
  );
}
