import { notFound } from "next/navigation";
import { isToolId, TOOLS } from "@/components/portal/tools/definitions";
import ToolDetail from "@/components/portal/tools/tool-detail";

// Personal daily tools. What is entered stays in this browser, so the page is rendered per request.
export const instant = false;

type Params = { params: Promise<{ tool: string }> };

export async function generateMetadata({ params }: Params) {
  const { tool } = await params;
  const title = TOOLS.find((t) => t.id === tool)?.title ?? "My tools";
  return { title: `${title} | Patient portal` };
}

export default async function PortalToolPage({ params }: Params) {
  const { tool } = await params;
  if (!isToolId(tool)) notFound();
  return <ToolDetail id={tool} />;
}
