/**
 * The AI assistant's questions. The clinic picks from this list; it never types a free question. That keeps
 * answers predictable, keeps the cost per question known, and means nothing typed by a user reaches the model.
 * Shared by the browser (to show the list) and the server (to check access and cost).
 */

export type AssistantArea = "dashboard" | "patients" | "queue" | "appointments" | "billing" | "reports" | "general";

export type AssistantQuestion = {
  id: string;
  label: string;
  /** Pages where the question is offered. */
  areas: AssistantArea[];
  /** Credits one answer costs. Answers from earlier the same day are free. */
  credits: number;
  /** Clinic roles allowed to ask. Money and staff-level questions are for managers. */
  roles: "all" | string[];
};

/** A typed question costs this many credits. It is matched to one predefined question, then answered from the same facts. */
export const FREE_TEXT_CREDITS = 2;
export const FREE_TEXT_MAX_CHARS = 300;

const MANAGERS = ["OWNER", "ADMIN"];

export const ASSISTANT_QUESTIONS: AssistantQuestion[] = [
  { id: "performance", label: "How is the clinic performing this month?", areas: ["dashboard", "reports", "general"], credits: 1, roles: "all" },
  { id: "full_analysis", label: "Full analysis: performance, money and growth", areas: ["dashboard", "reports"], credits: 3, roles: MANAGERS },
  { id: "patient_mix", label: "What types of patients do we see?", areas: ["patients", "reports"], credits: 1, roles: "all" },
  { id: "growth", label: "How are patients growing over the last 6 months?", areas: ["patients", "reports", "dashboard"], credits: 1, roles: "all" },
  { id: "finance", label: "What is our revenue and what is still unpaid this month?", areas: ["billing", "reports", "dashboard"], credits: 1, roles: MANAGERS },
  { id: "outstanding", label: "Which bills are unpaid, and how old are they?", areas: ["billing"], credits: 1, roles: [...MANAGERS, "RECEPTIONIST"] },
  { id: "doctor_load", label: "How busy is each doctor this month?", areas: ["appointments", "reports", "dashboard"], credits: 1, roles: MANAGERS },
  { id: "no_shows", label: "What is our no-show and cancellation rate?", areas: ["appointments", "reports"], credits: 1, roles: "all" },
  { id: "booking_sources", label: "Where are our bookings coming from?", areas: ["appointments"], credits: 1, roles: "all" },
  { id: "queue_today", label: "How is today's queue going?", areas: ["queue", "dashboard"], credits: 1, roles: "all" },
];

/** Which set of questions a page offers, from its address. */
export function areaForPath(pathname: string): AssistantArea {
  const first = pathname.split("/")[1] ?? "";
  if (first === "dashboard") return "dashboard";
  if (first === "patients") return "patients";
  if (first === "queue") return "queue";
  if (first === "appointments") return "appointments";
  if (first === "billing") return "billing";
  if (first === "reports") return "reports";
  return "general";
}

export function questionById(id: string): AssistantQuestion | undefined {
  return ASSISTANT_QUESTIONS.find((q) => q.id === id);
}

/** The questions a person with this clinic role can ask on this page. */
export function questionsFor(area: AssistantArea, role: string): AssistantQuestion[] {
  return ASSISTANT_QUESTIONS.filter((q) => (q.areas.includes(area) || area === "general") && (q.roles === "all" || q.roles.includes(role)));
}
