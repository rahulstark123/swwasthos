import NotificationsView from "@/components/app/notifications-view";

export const metadata = { title: "Notifications" };

// Shows the signed-in person's own alerts, so it is rendered per request.
export const instant = false;

export default function NotificationsPage() {
  return <NotificationsView />;
}
