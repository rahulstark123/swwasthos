import NotificationSettings from "@/components/app/settings/notification-settings";

export const metadata = { title: "Notifications | Settings" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default function Page() {
  return <NotificationSettings />;
}

