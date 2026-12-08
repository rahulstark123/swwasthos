import ToolCards from "@/components/portal/tools/tool-cards";

export const metadata = { title: "My tools | Patient portal" };

// Personal daily tools. What is entered stays in this browser, so the page is rendered per request.
export const instant = false;

export default function PortalToolsPage() {
  return (
    <>
      <div className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">My tools</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Simple things to check each day. What you enter here is saved on this device only.
        </p>
      </div>
      <ToolCards />
    </>
  );
}
