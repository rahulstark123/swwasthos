import BillingView from "@/components/app/billing-view";

export const metadata = { title: "Billing | Swwasth OS" };

// Shows the signed-in user's own data, so it is rendered per request.
export const instant = false;

export default function BillingPage() {
  return <BillingView />;
}
