import DashboardView from "@/components/app/dashboard-view";

export const metadata = { title: "Dashboard" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default function DashboardPage() {
  return <DashboardView />;
}
