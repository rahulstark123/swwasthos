export const TOOL_IDS = ["water", "walking", "medicines", "feeling", "questions", "weight"] as const;
export type ToolId = (typeof TOOL_IDS)[number];

export type ToolDefinition = { id: ToolId; title: string; description: string; icon: string };

export const TOOLS: ToolDefinition[] = [
  { id: "water", title: "Water", description: "Count the glasses you drink each day, and see your pattern.", icon: "water_drop" },
  { id: "walking", title: "Walking", description: "Log your walks and see how many minutes you have done.", icon: "directions_walk" },
  { id: "medicines", title: "Medicines", description: "Keep your medicine list and tick off what you have taken.", icon: "medication" },
  { id: "feeling", title: "How I feel", description: "Pick how you feel each day and look back at the last weeks.", icon: "mood" },
  { id: "questions", title: "Questions for my visit", description: "Write down what to ask your doctor, so nothing is forgotten.", icon: "edit_note" },
  { id: "weight", title: "Weight", description: "Log your weight and see the change over time.", icon: "monitor_weight" },
];

export const isToolId = (value: string): value is ToolId => (TOOL_IDS as readonly string[]).includes(value);
