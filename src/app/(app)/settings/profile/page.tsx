import ProfileSettings from "@/components/app/settings/profile-settings";

export const metadata = { title: "Profile | Settings | Swwasth OS" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default function ProfileSettingsPage() {
  return <ProfileSettings />;
}
