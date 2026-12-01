import { findDrug } from "@/lib/clinical-reference";
import type { Medication, Patient } from "@/lib/mock-data";

export type Flag = { level: "critical" | "warning" | "ok"; label: string };

export function bpFlag(sys: number, dia: number): Flag {
  if (!sys || !dia) return { level: "ok", label: "" };
  if (sys >= 180 || dia >= 120) return { level: "critical", label: "Very high" };
  if (sys >= 140 || dia >= 90) return { level: "warning", label: "High" };
  if (sys < 90 || dia < 60) return { level: "warning", label: "Low" };
  return { level: "ok", label: "Normal" };
}

export function pulseFlag(p: number): Flag {
  if (!p) return { level: "ok", label: "" };
  if (p > 100) return { level: "warning", label: "High" };
  if (p < 50) return { level: "warning", label: "Low" };
  return { level: "ok", label: "Normal" };
}

export function tempFlag(t: number): Flag {
  if (!t) return { level: "ok", label: "" };
  if (t >= 103) return { level: "critical", label: "High fever" };
  if (t >= 100.4) return { level: "warning", label: "Fever" };
  return { level: "ok", label: "Normal" };
}

export function spo2Flag(s: number): Flag {
  if (!s) return { level: "ok", label: "" };
  if (s < 90) return { level: "critical", label: "Very low" };
  if (s < 94) return { level: "warning", label: "Low" };
  return { level: "ok", label: "Normal" };
}

// WHO adult BMI categories
export function bmiCategory(b: number): Flag {
  if (!b) return { level: "ok", label: "" };
  if (b < 18.5) return { level: "warning", label: "Underweight" };
  if (b < 25) return { level: "ok", label: "Healthy weight" };
  if (b < 30) return { level: "warning", label: "Overweight" };
  return { level: "warning", label: "Obesity" };
}

export const flagClass: Record<Flag["level"], string> = {
  critical: "text-error",
  warning: "text-warning",
  ok: "text-success",
};

export const flagIcon: Record<Flag["level"], string> = {
  critical: "error",
  warning: "warning",
  ok: "check_circle",
};

export type RxLine = {
  id: number;
  name: string;
  strength: string;
  frequency: string;
  duration: string;
  note: string;
  continued: boolean;
};

export type RxAlert = { level: "critical" | "warning" | "info"; text: string };

// SAMPLE checks only, based on the small sample drug list. Not clinical decision support.
export function rxAlerts(line: RxLine, all: RxLine[], patient: Patient): RxAlert[] {
  const name = line.name.trim();
  if (!name) return [];
  const alerts: RxAlert[] = [];
  const drug = findDrug(name);
  const first = patient.name.split(" ")[0];

  if (drug) {
    for (const a of patient.allergies) {
      if (drug.allergyGroups.some((g) => g.toLowerCase() === a.substance.toLowerCase())) {
        alerts.push({
          level: "critical",
          text: `Allergy: ${first} is allergic to ${a.substance} (${a.reaction.toLowerCase()}, ${a.severity}). ${drug.name} is in the ${drug.drugClass.toLowerCase()} group.`,
        });
      }
    }
    const sameClass = all.filter((o) => o.id !== line.id && findDrug(o.name)?.drugClass === drug.drugClass && o.name.toLowerCase() !== name.toLowerCase());
    if (sameClass.length) {
      alerts.push({ level: "warning", text: `Same drug class as ${sameClass.map((o) => o.name).join(", ")} (${drug.drugClass}). Check this is intended.` });
    }
  } else {
    alerts.push({ level: "info", text: "Not in the sample drug list, so no safety check ran." });
  }

  const sameName = all.filter((o) => o.id !== line.id && o.name.trim().toLowerCase() === name.toLowerCase());
  if (sameName.length) alerts.push({ level: "warning", text: `${name} appears more than once in this prescription.` });

  if (!line.continued) {
    const current: Medication | undefined = patient.medications.find((m) => m.name.toLowerCase() === name.toLowerCase());
    if (current) {
      alerts.push({
        level: "warning",
        text: `Already taking ${current.name} ${current.strength} since ${current.since}. Use "Continue current medicines" if this is a repeat.`,
      });
    }
  }
  return alerts;
}

export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function shortDate(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function sexLabel(sex: Patient["sex"]) {
  return sex === "M" ? "Male" : sex === "F" ? "Female" : sex === "O" ? "Other" : "Not recorded";
}

/** "12 Jun 1990 (34 y)", or "Not recorded" when the date of birth is missing. */
export function dobLabel(dob: string, age: number | null) {
  if (!dob) return "Not recorded";
  return age === null ? shortDate(dob) : `${shortDate(dob)} (${age} y)`;
}
