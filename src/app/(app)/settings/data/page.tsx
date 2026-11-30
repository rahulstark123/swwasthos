import DataSettings from "@/components/app/settings/data-settings";

export const metadata = { title: "Data and privacy | Settings | Swwasth OS" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default function Page() {
  return <DataSettings />;
}

