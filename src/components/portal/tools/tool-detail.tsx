import Link from "next/link";
import type { ComponentType } from "react";
import { Icon, PageHeader } from "@/components/app/ui";
import { TOOLS, type ToolId } from "./definitions";
import { FeelingPanel, MedicinesPanel, QuestionsPanel, WalkingPanel, WaterPanel, WeightPanel } from "./tool-panels";

const PANELS: Record<ToolId, ComponentType> = {
  water: WaterPanel,
  walking: WalkingPanel,
  medicines: MedicinesPanel,
  feeling: FeelingPanel,
  questions: QuestionsPanel,
  weight: WeightPanel,
};

export default function ToolDetail({ id }: { id: ToolId }) {
  const tool = TOOLS.find((t) => t.id === id);
  if (!tool) return null;
  const Panel = PANELS[id];

  return (
    <>
      <Link href="/portal/tools" className="inline-flex w-fit items-center gap-1 font-label text-label-lg text-primary hover:underline">
        <Icon name="arrow_back" className="text-title-md" />
        All tools
      </Link>
      <PageHeader eyebrow="My tools" title={tool.title} description={tool.description} />
      <Panel />
    </>
  );
}
