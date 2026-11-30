import { redirect } from "next/navigation";

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default function SettingsIndex() {
  redirect("/settings/profile");
}
