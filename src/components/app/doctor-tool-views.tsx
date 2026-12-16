"use client";

import { useState, type ReactElement, type ReactNode } from "react";
import { Icon } from "./ui";
import {
  anionGap,
  bmi,
  bsa,
  CONVERSIONS,
  correctedCalcium,
  creatinineClearance,
  egfrCkdEpi2021,
  idealBodyWeight,
  ivDrip,
  meanArterialPressure,
  qtcBazett,
  REFERENCE_GROUPS,
  weightBasedDose,
  type Sex,
} from "@/lib/clinical-tools";

export type ToolId =
  | "bmi"
  | "bsa"
  | "map"
  | "egfr"
  | "crcl"
  | "ibw"
  | "qtc"
  | "anion"
  | "calcium"
  | "dose"
  | "drip"
  | "convert"
  | "reference";

export const TOOLS: { id: ToolId; title: string; blurb: string; icon: string; group: "Calculators" | "Biology and references" }[] = [
  { id: "bmi", title: "Body mass index", blurb: "Weight and height to BMI", icon: "monitor_weight", group: "Calculators" },
  { id: "bsa", title: "Body surface area", blurb: "For chemo and some drug doses", icon: "person", group: "Calculators" },
  { id: "map", title: "Mean arterial pressure", blurb: "From systolic and diastolic", icon: "monitor_heart", group: "Calculators" },
  { id: "egfr", title: "Kidney function (eGFR)", blurb: "CKD-EPI 2021 from creatinine", icon: "science", group: "Calculators" },
  { id: "crcl", title: "Creatinine clearance", blurb: "Cockcroft-Gault, for drug dosing", icon: "biotech", group: "Calculators" },
  { id: "ibw", title: "Ideal body weight", blurb: "Devine formula", icon: "person", group: "Calculators" },
  { id: "qtc", title: "Corrected QT (QTc)", blurb: "Bazett, from QT and heart rate", icon: "favorite", group: "Calculators" },
  { id: "anion", title: "Anion gap", blurb: "From sodium, chloride, bicarbonate", icon: "science", group: "Biology and references" },
  { id: "calcium", title: "Corrected calcium", blurb: "Calcium adjusted for albumin", icon: "science", group: "Biology and references" },
  { id: "dose", title: "Weight-based dose", blurb: "mg per kg to a dose", icon: "medication", group: "Calculators" },
  { id: "drip", title: "IV drip rate", blurb: "mL per hour and drops per minute", icon: "water_drop", group: "Calculators" },
  { id: "convert", title: "Lab unit converter", blurb: "mg/dL to mmol/L and more", icon: "swap_horiz", group: "Biology and references" },
  { id: "reference", title: "Normal lab ranges", blurb: "Typical adult values", icon: "menu_book", group: "Biology and references" },
];

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2 font-body text-body-md text-on-surface focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";

/** The text the person typed as a number. Blank or unreadable input is NaN, which the tools treat as missing. */
const num = (s: string) => (s.trim() === "" ? NaN : Number(s));

function Field({ label, value, onChange, unit, step, placeholder }: { label: string; value: string; onChange: (v: string) => void; unit?: string; step?: string; placeholder?: string }) {
  return (
    <label className="flex flex-col gap-1 font-label text-label-md text-on-surface">
      {label}
      <span className="flex items-center gap-2">
        <input type="number" inputMode="decimal" min={0} step={step ?? "any"} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={input} />
        {unit && <span className="w-24 shrink-0 font-body text-body-sm font-normal text-on-surface-variant">{unit}</span>}
      </span>
    </label>
  );
}

function SexField({ value, onChange }: { value: Sex; onChange: (v: Sex) => void }) {
  return (
    <label className="flex flex-col gap-1 font-label text-label-md text-on-surface">
      Sex
      <select value={value} onChange={(e) => onChange(e.target.value as Sex)} className={input}>
        <option value="M">Male</option>
        <option value="F">Female</option>
      </select>
    </label>
  );
}

/** The answer, or a prompt until every value is filled in. */
function Result({ ready, value, unit, label, note }: { ready: boolean; value: string | null; unit?: string; label?: string; note?: string }) {
  if (!ready || value === null) {
    return <p className="rounded-md bg-background p-gutter-md font-body text-body-sm text-on-surface-variant">Enter the values to see the result.</p>;
  }
  return (
    <div role="status" className="flex flex-col gap-1 rounded-md border border-outline-variant bg-background p-gutter-md">
      <p className="font-body text-body-sm text-on-surface-variant">{label ?? "Result"}</p>
      <p className="font-headline text-headline-md tabular-nums text-on-surface">
        {value}
        {unit && <span className="ml-2 font-body text-body-md font-normal text-on-surface-variant">{unit}</span>}
      </p>
      {note && <p className="font-body text-body-sm text-on-surface-variant">{note}</p>}
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="font-body text-body-sm text-on-surface-variant">{children}</p>;
}

const fixed = (v: number, d: number) => v.toFixed(d);

function BmiTool() {
  const [h, setH] = useState("");
  const [w, setW] = useState("");
  const r = bmi(num(h), num(w));
  return (
    <div className="flex flex-col gap-gutter-md">
      <Field label="Height" value={h} onChange={setH} unit="cm" />
      <Field label="Weight" value={w} onChange={setW} unit="kg" />
      <Result ready={!!r} value={r ? fixed(r.value, 1) : null} unit="kg/m²" label={r?.category} />
      <Note>Adult cut-offs: under 18.5 underweight, 18.5–24.9 healthy, 25–29.9 overweight, 30 or more obese.</Note>
    </div>
  );
}

function BsaTool() {
  const [h, setH] = useState("");
  const [w, setW] = useState("");
  const r = bsa(num(h), num(w));
  return (
    <div className="flex flex-col gap-gutter-md">
      <Field label="Height" value={h} onChange={setH} unit="cm" />
      <Field label="Weight" value={w} onChange={setW} unit="kg" />
      <Result ready={r !== null} value={r !== null ? fixed(r, 2) : null} unit="m²" label="Body surface area" />
      <Note>Mosteller formula.</Note>
    </div>
  );
}

function MapTool() {
  const [s, setS] = useState("");
  const [d, setD] = useState("");
  const r = meanArterialPressure(num(s), num(d));
  return (
    <div className="flex flex-col gap-gutter-md">
      <Field label="Systolic" value={s} onChange={setS} unit="mmHg" />
      <Field label="Diastolic" value={d} onChange={setD} unit="mmHg" />
      <Result ready={r !== null} value={r !== null ? fixed(r, 0) : null} unit="mmHg" label="Mean arterial pressure" />
      <Note>Usually about 70–100 mmHg. Diastolic must not be higher than systolic.</Note>
    </div>
  );
}

function EgfrTool() {
  const [age, setAge] = useState("");
  const [sex, setSex] = useState<Sex>("M");
  const [cr, setCr] = useState("");
  const r = egfrCkdEpi2021(num(age), sex, num(cr));
  return (
    <div className="flex flex-col gap-gutter-md">
      <Field label="Age" value={age} onChange={setAge} unit="years" step="1" />
      <SexField value={sex} onChange={setSex} />
      <Field label="Serum creatinine" value={cr} onChange={setCr} unit="mg/dL" />
      <Result ready={!!r} value={r ? fixed(r.value, 0) : null} unit="mL/min/1.73 m²" label={r?.stage} />
      <Note>CKD-EPI 2021, without race. One value is not a diagnosis: kidney function is judged on values repeated over at least three months.</Note>
    </div>
  );
}

function CrclTool() {
  const [age, setAge] = useState("");
  const [sex, setSex] = useState<Sex>("M");
  const [w, setW] = useState("");
  const [cr, setCr] = useState("");
  const r = creatinineClearance(num(age), sex, num(w), num(cr));
  return (
    <div className="flex flex-col gap-gutter-md">
      <Field label="Age" value={age} onChange={setAge} unit="years" step="1" />
      <SexField value={sex} onChange={setSex} />
      <Field label="Weight" value={w} onChange={setW} unit="kg" />
      <Field label="Serum creatinine" value={cr} onChange={setCr} unit="mg/dL" />
      <Result ready={r !== null} value={r !== null ? fixed(r, 0) : null} unit="mL/min" label="Creatinine clearance" />
      <Note>Cockcroft-Gault, used for many drug dose adjustments. Uses the actual weight.</Note>
    </div>
  );
}

function IbwTool() {
  const [h, setH] = useState("");
  const [sex, setSex] = useState<Sex>("M");
  const r = idealBodyWeight(num(h), sex);
  return (
    <div className="flex flex-col gap-gutter-md">
      <Field label="Height" value={h} onChange={setH} unit="cm" />
      <SexField value={sex} onChange={setSex} />
      <Result ready={r !== null} value={r !== null ? fixed(r, 1) : null} unit="kg" label="Ideal body weight" />
      <Note>Devine formula: 50 kg for a man or 45.5 kg for a woman at 5 feet, plus 2.3 kg for each inch over 5 feet.</Note>
    </div>
  );
}

function QtcTool() {
  const [qt, setQt] = useState("");
  const [hr, setHr] = useState("");
  const r = qtcBazett(num(qt), num(hr));
  return (
    <div className="flex flex-col gap-gutter-md">
      <Field label="QT interval" value={qt} onChange={setQt} unit="ms" />
      <Field label="Heart rate" value={hr} onChange={setHr} unit="bpm" />
      <Result ready={r !== null} value={r !== null ? fixed(r, 0) : null} unit="ms" label="QTc (Bazett)" />
      <Note>Above about 450 ms in men or 460 ms in women is usually called prolonged. Bazett is less accurate at fast heart rates.</Note>
    </div>
  );
}

function AnionTool() {
  const [na, setNa] = useState("");
  const [cl, setCl] = useState("");
  const [hco3, setHco3] = useState("");
  const r = anionGap(num(na), num(cl), num(hco3));
  return (
    <div className="flex flex-col gap-gutter-md">
      <Field label="Sodium" value={na} onChange={setNa} unit="mmol/L" />
      <Field label="Chloride" value={cl} onChange={setCl} unit="mmol/L" />
      <Field label="Bicarbonate" value={hco3} onChange={setHco3} unit="mmol/L" />
      <Result ready={r !== null} value={r !== null ? fixed(r, 1) : null} unit="mmol/L" label="Anion gap" />
      <Note>Typical 8–12 mmol/L. Each lab has its own range, so check the report.</Note>
    </div>
  );
}

function CalciumTool() {
  const [ca, setCa] = useState("");
  const [alb, setAlb] = useState("");
  const r = correctedCalcium(num(ca), num(alb));
  return (
    <div className="flex flex-col gap-gutter-md">
      <Field label="Total calcium" value={ca} onChange={setCa} unit="mg/dL" />
      <Field label="Albumin" value={alb} onChange={setAlb} unit="g/dL" />
      <Result ready={r !== null} value={r !== null ? fixed(r, 1) : null} unit="mg/dL" label="Corrected calcium" />
      <Note>Calcium plus 0.8 × (4 − albumin). Typical 8.5–10.2 mg/dL.</Note>
    </div>
  );
}

function DoseTool() {
  const [mgKg, setMgKg] = useState("");
  const [w, setW] = useState("");
  const [times, setTimes] = useState("");
  const r = weightBasedDose(num(mgKg), num(w), num(times));
  return (
    <div className="flex flex-col gap-gutter-md">
      <Field label="Dose per kilogram" value={mgKg} onChange={setMgKg} unit="mg/kg" />
      <Field label="Weight" value={w} onChange={setW} unit="kg" />
      <Field label="Doses per day" value={times} onChange={setTimes} unit="times" step="1" />
      <Result ready={r !== null} value={r ? `${fixed(r.perDose, 0)} mg per dose` : null} label={r ? `${fixed(r.perDay, 0)} mg per day` : undefined} />
      <Note>Check the answer against the drug&apos;s own guidance, including any maximum single dose. This does not replace that check.</Note>
    </div>
  );
}

function DripTool() {
  const [vol, setVol] = useState("");
  const [hours, setHours] = useState("");
  const [factor, setFactor] = useState("20");
  const r = ivDrip(num(vol), num(hours), num(factor));
  return (
    <div className="flex flex-col gap-gutter-md">
      <Field label="Volume to give" value={vol} onChange={setVol} unit="mL" />
      <Field label="Time" value={hours} onChange={setHours} unit="hours" />
      <label className="flex flex-col gap-1 font-label text-label-md text-on-surface">
        Giving set
        <select value={factor} onChange={(e) => setFactor(e.target.value)} className={input}>
          <option value="15">15 drops per mL</option>
          <option value="20">20 drops per mL</option>
          <option value="60">60 drops per mL (micro-drip)</option>
        </select>
      </label>
      <Result ready={!!r} value={r ? fixed(r.mlPerHour, 1) : null} unit="mL/h" label={r ? `${fixed(r.dropsPerMinute, 0)} drops per minute` : undefined} />
      <Note>Check the giving set printed on the pack before you set the rate.</Note>
    </div>
  );
}

function ConvertTool() {
  const [id, setId] = useState(CONVERSIONS[0].id);
  const [reverse, setReverse] = useState(false);
  const [value, setValue] = useState("");
  const c = CONVERSIONS.find((x) => x.id === id) ?? CONVERSIONS[0];
  const v = num(value);
  const out = reverse ? v / c.factor : v * c.factor;
  const fromUnit = reverse ? c.to : c.from;
  const toUnit = reverse ? c.from : c.to;
  return (
    <div className="flex flex-col gap-gutter-md">
      <label className="flex flex-col gap-1 font-label text-label-md text-on-surface">
        Test
        <select value={id} onChange={(e) => setId(e.target.value)} className={input}>
          {CONVERSIONS.map((x) => (
            <option key={x.id} value={x.id}>
              {x.label} ({x.from} to {x.to})
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        onClick={() => setReverse((r) => !r)}
        className="inline-flex w-fit items-center gap-2 rounded-full border border-outline-variant bg-surface px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low"
      >
        <Icon name="swap_horiz" className="text-title-md" />
        Convert {toUnit} to {fromUnit}
      </button>
      <Field label={`Value in ${fromUnit}`} value={value} onChange={setValue} unit={fromUnit} />
      <Result ready={Number.isFinite(out)} value={Number.isFinite(out) ? fixed(out, c.decimals) : null} unit={toUnit} label={c.label} />
    </div>
  );
}

function ReferenceTool() {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const groups = REFERENCE_GROUPS.map((g) => ({
    ...g,
    rows: g.rows.filter((r) => !needle || r.test.toLowerCase().includes(needle) || g.title.toLowerCase().includes(needle)),
  })).filter((g) => g.rows.length > 0);
  return (
    <div className="flex flex-col gap-gutter-md">
      <label className="flex h-10 items-center gap-2 rounded-sm border border-outline bg-surface px-gutter-md focus-within:border-emerald focus-within:ring-[3px] focus-within:ring-emerald/20">
        <Icon name="search" className="text-title-md text-on-surface-variant" />
        <span className="sr-only">Search the reference ranges</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search a test"
          className="w-full border-0 bg-transparent p-0 font-body text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:ring-0"
        />
      </label>
      {groups.length === 0 && <p className="font-body text-body-md text-on-surface-variant">No test matches that search.</p>}
      {groups.map((g) => (
        <section key={g.title} className="flex flex-col gap-2">
          <h3 className="font-label text-label-lg text-on-surface-variant">{g.title}</h3>
          <ul className="divide-y divide-outline-variant rounded-md border border-outline-variant bg-surface">
            {g.rows.map((r) => (
              <li key={r.test} className="flex flex-col gap-0.5 px-gutter-md py-2">
                <p className="font-label text-label-lg text-on-surface">{r.test}</p>
                <p className="font-body text-body-sm text-on-surface">{r.range}</p>
                {r.note && <p className="font-body text-body-sm text-on-surface-variant">{r.note}</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Note>Typical adult values. Labs differ, so the range printed on the patient&apos;s own report always comes first.</Note>
    </div>
  );
}

const VIEWS: Record<ToolId, () => ReactElement> = {
  bmi: BmiTool,
  bsa: BsaTool,
  map: MapTool,
  egfr: EgfrTool,
  crcl: CrclTool,
  ibw: IbwTool,
  qtc: QtcTool,
  anion: AnionTool,
  calcium: CalciumTool,
  dose: DoseTool,
  drip: DripTool,
  convert: ConvertTool,
  reference: ReferenceTool,
};

/** One tool. Its inputs are kept while it is on screen, and cleared when the person leaves it. */
export function ToolView({ id }: { id: ToolId }) {
  const View = VIEWS[id];
  return <View />;
}
