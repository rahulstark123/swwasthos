/**
 * Small clinical calculators and reference values for the doctor's side panel. Pure functions: no sample
 * data and no network. Each calculator returns null when an input is missing or out of range, so the screen
 * can ask for the value instead of showing a wrong number.
 */

export type Sex = "M" | "F";

const finite = (n: number) => Number.isFinite(n);
const positive = (n: number) => finite(n) && n > 0;

/** Body mass index, kg/m². */
export function bmi(heightCm: number, weightKg: number): { value: number; category: string } | null {
  if (!positive(heightCm) || !positive(weightKg)) return null;
  const value = weightKg / (heightCm / 100) ** 2;
  const category = value < 18.5 ? "Underweight" : value < 25 ? "Healthy weight" : value < 30 ? "Overweight" : "Obese";
  return { value, category };
}

/** Body surface area, m² (Mosteller). */
export function bsa(heightCm: number, weightKg: number): number | null {
  if (!positive(heightCm) || !positive(weightKg)) return null;
  return Math.sqrt((heightCm * weightKg) / 3600);
}

/** Mean arterial pressure, mmHg: (systolic + 2 × diastolic) / 3. */
export function meanArterialPressure(systolic: number, diastolic: number): number | null {
  if (!positive(systolic) || !positive(diastolic) || diastolic > systolic) return null;
  return (systolic + 2 * diastolic) / 3;
}

/**
 * Kidney filtration rate, mL/min/1.73 m², CKD-EPI 2021 (race-free). Creatinine in mg/dL.
 */
export function egfrCkdEpi2021(age: number, sex: Sex, creatinineMgDl: number): { value: number; stage: string } | null {
  if (!positive(age) || age > 120 || !positive(creatinineMgDl)) return null;
  const female = sex === "F";
  const kappa = female ? 0.7 : 0.9;
  const alpha = female ? -0.241 : -0.302;
  const value =
    142 * Math.min(creatinineMgDl / kappa, 1) ** alpha * Math.max(creatinineMgDl / kappa, 1) ** -1.2 * 0.9938 ** age * (female ? 1.012 : 1);
  const stage =
    value >= 90 ? "G1: normal or high" : value >= 60 ? "G2: mildly reduced" : value >= 45 ? "G3a: mild to moderate" : value >= 30 ? "G3b: moderate to severe" : value >= 15 ? "G4: severely reduced" : "G5: kidney failure range";
  return { value, stage };
}

/** Creatinine clearance, mL/min (Cockcroft-Gault). Uses the actual body weight. */
export function creatinineClearance(age: number, sex: Sex, weightKg: number, creatinineMgDl: number): number | null {
  if (!positive(age) || !positive(weightKg) || !positive(creatinineMgDl)) return null;
  const value = ((140 - age) * weightKg) / (72 * creatinineMgDl);
  return sex === "F" ? value * 0.85 : value;
}

/** Ideal body weight, kg (Devine). */
export function idealBodyWeight(heightCm: number, sex: Sex): number | null {
  if (!positive(heightCm)) return null;
  const inchesOver60 = Math.max(0, heightCm / 2.54 - 60);
  return (sex === "F" ? 45.5 : 50) + 2.3 * inchesOver60;
}

/** Corrected QT interval, ms (Bazett). QT in ms, heart rate in beats per minute. */
export function qtcBazett(qtMs: number, heartRate: number): number | null {
  if (!positive(qtMs) || !positive(heartRate)) return null;
  return qtMs / Math.sqrt(60 / heartRate);
}

/** Anion gap, mmol/L: sodium − (chloride + bicarbonate). */
export function anionGap(sodium: number, chloride: number, bicarbonate: number): number | null {
  if (![sodium, chloride, bicarbonate].every(finite)) return null;
  if (sodium < 0 || chloride < 0 || bicarbonate < 0) return null;
  return sodium - (chloride + bicarbonate);
}

/** Calcium corrected for albumin, mg/dL: calcium + 0.8 × (4 − albumin). Albumin in g/dL. */
export function correctedCalcium(calciumMgDl: number, albuminGdl: number): number | null {
  if (!positive(calciumMgDl) || !positive(albuminGdl)) return null;
  return calciumMgDl + 0.8 * (4 - albuminGdl);
}

/** Weight-based dose: mg per dose and mg per day. */
export function weightBasedDose(mgPerKg: number, weightKg: number, timesPerDay: number): { perDose: number; perDay: number } | null {
  if (!positive(mgPerKg) || !positive(weightKg) || !positive(timesPerDay)) return null;
  const perDose = mgPerKg * weightKg;
  return { perDose, perDay: perDose * timesPerDay };
}

/**
 * IV drip. Rate in mL/h, and drops per minute for a giving set with the given drop factor (drops per mL,
 * usually 15, 20 or 60).
 */
export function ivDrip(volumeMl: number, hours: number, dropFactor: number): { mlPerHour: number; dropsPerMinute: number } | null {
  if (!positive(volumeMl) || !positive(hours) || !positive(dropFactor)) return null;
  return { mlPerHour: volumeMl / hours, dropsPerMinute: (volumeMl * dropFactor) / (hours * 60) };
}

/** Unit conversions: value in the "from" unit × factor gives the "to" unit. */
export type Conversion = { id: string; label: string; from: string; to: string; factor: number; decimals: number };

export const CONVERSIONS: Conversion[] = [
  { id: "glucose", label: "Glucose", from: "mg/dL", to: "mmol/L", factor: 1 / 18.016, decimals: 2 },
  { id: "creatinine", label: "Creatinine", from: "mg/dL", to: "µmol/L", factor: 88.4, decimals: 0 },
  { id: "cholesterol", label: "Cholesterol", from: "mg/dL", to: "mmol/L", factor: 1 / 38.67, decimals: 2 },
  { id: "bilirubin", label: "Bilirubin", from: "mg/dL", to: "µmol/L", factor: 17.1, decimals: 1 },
  { id: "hemoglobin", label: "Hemoglobin", from: "g/dL", to: "g/L", factor: 10, decimals: 1 },
  { id: "urea", label: "Blood urea nitrogen (BUN)", from: "mg/dL", to: "mmol/L urea", factor: 0.357, decimals: 2 },
];

/** Typical adult reference values. Labs differ, so the range printed on a patient's report always comes first. */
export type ReferenceRow = { test: string; range: string; note?: string };
export type ReferenceGroup = { title: string; rows: ReferenceRow[] };

export const REFERENCE_GROUPS: ReferenceGroup[] = [
  {
    title: "Blood count",
    rows: [
      { test: "Haemoglobin", range: "Men 13.5–17.5 g/dL · Women 12.0–15.5 g/dL" },
      { test: "White cells (WBC)", range: "4.0–11.0 × 10⁹/L" },
      { test: "Platelets", range: "150–400 × 10⁹/L" },
    ],
  },
  {
    title: "Electrolytes and kidney",
    rows: [
      { test: "Sodium", range: "135–145 mmol/L" },
      { test: "Potassium", range: "3.5–5.0 mmol/L" },
      { test: "Creatinine", range: "Men 0.7–1.3 · Women 0.6–1.1 mg/dL" },
      { test: "Blood urea nitrogen (BUN)", range: "7–20 mg/dL" },
    ],
  },
  {
    title: "Sugar and lipids",
    rows: [
      { test: "Fasting glucose", range: "70–99 mg/dL", note: "100–125 is pre-diabetes range" },
      { test: "HbA1c", range: "Below 5.7 %", note: "5.7–6.4 % pre-diabetes · 6.5 % or more diabetes range" },
      { test: "Total cholesterol", range: "Below 200 mg/dL", note: "desirable" },
      { test: "Triglycerides", range: "Below 150 mg/dL" },
    ],
  },
  {
    title: "Liver and minerals",
    rows: [
      { test: "ALT", range: "7–56 U/L" },
      { test: "AST", range: "10–40 U/L" },
      { test: "Total bilirubin", range: "0.1–1.2 mg/dL" },
      { test: "Albumin", range: "3.5–5.0 g/dL" },
      { test: "Calcium", range: "8.5–10.2 mg/dL" },
    ],
  },
  {
    title: "Thyroid, inflammation and vitamins",
    rows: [
      { test: "TSH", range: "0.4–4.0 mIU/L" },
      { test: "C-reactive protein (CRP)", range: "Below 10 mg/L" },
      { test: "Vitamin D (25-OH)", range: "30–100 ng/mL", note: "below 20 is deficient" },
    ],
  },
  {
    title: "Vital signs",
    rows: [
      { test: "Resting heart rate", range: "60–100 bpm" },
      { test: "Oxygen saturation", range: "95–100 %" },
      { test: "Blood pressure", range: "Below 120/80 mmHg", note: "normal range; 130/80 or more is high" },
    ],
  },
];
