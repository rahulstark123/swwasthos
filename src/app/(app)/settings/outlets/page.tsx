import OutletSettings from "@/components/app/settings/outlet-settings";

export const metadata = { title: "Outlets | Settings | Swwasth OS" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default function OutletSettingsPage() {
  return <OutletSettings />;
}
