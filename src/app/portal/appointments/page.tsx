import AppointmentsView from "@/components/portal/appointments-view";
import { currentUser } from "@/lib/auth/session";
import { portalFor } from "@/lib/portal-data";

export const metadata = { title: "Appointments | Patient portal" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default async function PortalAppointmentsPage() {
  const user = await currentUser();
  const view = user ? await portalFor(user.id) : null;
  if (!view) return null;

  return (
    <AppointmentsView
      clinicName={view.patient.clinicName}
      bookingSlug={view.patient.bookingSlug}
      todayISO={view.todayISO}
      doctors={view.doctors}
      upcoming={view.upcoming}
      past={view.past}
      dateFormat={view.patient.dateFormat}
    />
  );
}
