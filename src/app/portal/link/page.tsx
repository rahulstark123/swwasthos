import LinkRecord from "@/components/portal/link-record";

export const metadata = { title: "Link another doctor | Patient portal" };

// Reads the signed-in user on every request, so it cannot be an instant (prerendered) navigation.
export const instant = false;

export default function PortalLinkPage() {
  return <LinkRecord another />;
}
