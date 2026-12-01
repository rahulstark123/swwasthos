import IntegrationSettings from "@/components/app/settings/integration-settings";

export const metadata = { title: "Integrations | Settings | Swwasth OS" };

// Shows the signed-in user's own connections, so it is rendered per request.
export const instant = false;

export default async function IntegrationSettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  // The OAuth callback sends people back with ?connected=… or ?error=…; the screen turns that into a notice.
  const pick = (key: string) => (typeof query[key] === "string" ? `${key}=${query[key]}` : null);
  return <IntegrationSettings result={pick("connected") ?? pick("error")} />;
}
