/** Formatting for the patient portal. Plain functions, safe for the server and the browser. */

import { formatCount } from "@/lib/plans";

export function formatINR(rupees: number): string {
  return `₹${formatCount(Math.round(rupees))}`;
}

// Dose codes like "1-0-1" mean morning-afternoon-night. Patients get the plain-language version.
const doseWords: Record<string, string> = {
  "1-0-0": "Once a day, in the morning",
  "0-1-0": "Once a day, in the afternoon",
  "0-0-1": "Once a day, at night",
  "1-0-1": "Twice a day, morning and night",
  "1-1-1": "Three times a day",
  SOS: "Only when needed",
  night: "Once a day, at night",
};

/** "1-0-1 · 5 days" style text to plain words. Unknown text is returned as written. */
export function plainFrequency(text: string): string {
  const code = text.trim().split(" ")[0];
  return doseWords[code] ?? text;
}
