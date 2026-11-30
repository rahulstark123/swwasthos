import PlanSettings from "@/components/app/settings/plan-settings";

export const metadata = { title: "Plan and billing | Settings | Swwasth OS" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default function PlanSettingsPage() {
  return <PlanSettings />;
}
