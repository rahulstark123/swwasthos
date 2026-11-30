import SupportView from "@/components/app/support/support-view";

export const metadata = { title: "Support | Swwasth OS" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default function SupportPage() {
  return <SupportView />;
}
