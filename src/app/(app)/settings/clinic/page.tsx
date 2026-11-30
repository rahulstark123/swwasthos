import ClinicSettings from "@/components/app/settings/clinic-settings";

export const metadata = { title: "Clinic | Settings | Swwasth OS" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default function ClinicSettingsPage() {
  return <ClinicSettings />;
}
