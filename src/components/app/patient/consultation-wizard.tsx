"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Badge, Icon } from "../ui";
import { commonInvestigations, findDrug, frequencies, instructionLanguages, sampleDrugs, sampleIcd10, type IcdRef } from "@/lib/clinical-reference";
import { bmi, type Patient, type Visit } from "@/lib/mock-data";
import { clinicTodayISO, DEFAULT_TIME_ZONE } from "@/lib/date-format";
import {
  addDays,
  bmiCategory,
  bpFlag,
  flagClass,
  flagIcon,
  pulseFlag,
  rxAlerts,
  sexLabel,
  spo2Flag,
  tempFlag,
  type Flag,
  type RxAlert,
  type RxLine,
} from "./clinical-helpers";
import { useDateFormatter, useWorkspace } from "../workspace-context";

type Vitals = { systolic: string; diastolic: string; pulse: string; tempF: string; spo2: string; weightKg: string; heightCm: string };

type FormState = {
  vitals: Vitals;
  complaint: string;
  durationValue: string;
  durationUnit: "hours" | "days" | "weeks" | "months";
  severity: "" | "mild" | "moderate" | "severe";
  history: string;
  examination: string;
  diagnoses: IcdRef[];
  investigations: string[];
  advice: string;
  referral: string;
  followUp: string;
  meds: RxLine[];
  language: string;
  instructions: string;
  allergyOverride: boolean;
  overrideReason: string;
  approved: boolean;
};

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
const label = "flex flex-col gap-1 font-label text-label-lg text-on-surface";
const subLabel = "font-label text-label-md text-on-surface-variant";
const chip = (on: boolean) =>
  `rounded-full px-gutter-md py-1.5 font-label text-label-lg transition-colors duration-state-change ${
    on ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface"
  }`;

const blankLine = (id: number): RxLine => ({ id, name: "", strength: "", frequency: frequencies[0], duration: "", note: "", continued: false });

function initialState(p: Patient): FormState {
  const last = p.vitals[p.vitals.length - 1];
  return {
    vitals: { systolic: "", diastolic: "", pulse: "", tempF: "", spo2: "", weightKg: "", heightCm: last ? String(last.heightCm) : "" },
    complaint: "",
    durationValue: "",
    durationUnit: "days",
    severity: "",
    history: "",
    examination: "",
    diagnoses: [],
    investigations: [],
    advice: "",
    referral: "",
    followUp: "",
    meds: [blankLine(1)],
    language: "English",
    instructions: "",
    allergyOverride: false,
    overrideReason: "",
    approved: false,
  };
}

export const draftKey = (patientId: string) => `swwasth:draft:${patientId}`;
export const subscribeStorage = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};
export const readDraft = (key: string) => {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
};
const now = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

function FlagLine({ flag }: { flag: Flag }) {
  if (!flag.label) return <span className="h-4" aria-hidden="true" />;
  return (
    <span className={`inline-flex items-center gap-0.5 font-label text-label-md ${flagClass[flag.level]}`}>
      <Icon name={flagIcon[flag.level]} className="text-[14px]" />
      {flag.label}
    </span>
  );
}

const alertStyle: Record<RxAlert["level"], { box: string; icon: string }> = {
  critical: { box: "bg-error-container text-on-error-container", icon: "error" },
  warning: { box: "bg-warning-container text-on-warning-container", icon: "warning" },
  info: { box: "bg-surface-container-low text-on-surface-variant", icon: "info" },
};

type StepId = "vitals" | "history" | "exam" | "diagnosis" | "plan" | "rx" | "review";

export default function ConsultationWizard({
  patient,
  doctorName,
  onClose,
  onSigned,
}: {
  patient: Patient;
  doctorName: string;
  onClose: () => void;
  onSigned: (visit: Visit) => void;
}) {
  const fmtDate = useDateFormatter();
  const { load: workspaceLoad } = useWorkspace();
  const today = clinicTodayISO(workspaceLoad.status === "ready" ? workspaceLoad.data.workspace.timeZone : DEFAULT_TIME_ZONE);
  const key = draftKey(patient.id);
  const [form, setForm] = useState<FormState>(() => initialState(patient));
  const [step, setStep] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [draftHandled, setDraftHandled] = useState(false);
  const [signedAt, setSignedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [signError, setSignError] = useState<string | null>(null);
  const [dxQuery, setDxQuery] = useState("");
  const [customTest, setCustomTest] = useState("");
  const storedDraft = useSyncExternalStore(subscribeStorage, () => readDraft(key), () => null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  // Keep the latest onClose without re-running the open effect (which would steal focus while typing).
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  // On open: lock page scroll, focus the dialog title, close on Escape. Draft autosave keeps work safe.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    titleRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  // Autosave to this browser tab only (sessionStorage). Moves to the server with the backend.
  useEffect(() => {
    if (!dirty || signedAt) return;
    const t = setTimeout(() => {
      try {
        sessionStorage.setItem(key, JSON.stringify(form));
        setSavedAt(now());
      } catch {
        /* storage unavailable: keep working without autosave */
      }
    }, 800);
    return () => clearTimeout(t);
  }, [form, dirty, signedAt, key]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setDirty(true);
  };
  const setVital = (k: keyof Vitals, v: string) => {
    setForm((f) => ({ ...f, vitals: { ...f.vitals, [k]: v } }));
    setDirty(true);
  };

  const restoreDraft = () => {
    try {
      if (storedDraft) setForm(JSON.parse(storedDraft) as FormState);
      setDirty(true);
    } catch {
      /* ignore a corrupt draft */
    }
    setDraftHandled(true);
  };
  const discardDraft = () => {
    try {
      sessionStorage.removeItem(key);
    } catch {
      /* ignore */
    }
    setDraftHandled(true);
  };

  const n = (s: string) => (s.trim() === "" ? 0 : Number(s));
  const v = form.vitals;
  const bmiValue = bmi(n(v.weightKg), n(v.heightCm));

  const updateLine = (id: number, patch: Partial<RxLine>) => set("meds", form.meds.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const nextId = () => Math.max(0, ...form.meds.map((m) => m.id)) + 1;
  const addLine = () => set("meds", [...form.meds, blankLine(nextId())]);
  const removeLine = (id: number) => set("meds", form.meds.length > 1 ? form.meds.filter((m) => m.id !== id) : [blankLine(nextId())]);
  const continueCurrent = () => {
    let id = nextId();
    const kept = form.meds.filter((m) => m.name.trim());
    const existing = new Set(kept.map((m) => m.name.toLowerCase()));
    const added = patient.medications
      .filter((m) => !existing.has(m.name.toLowerCase()))
      .map((m) => ({ id: id++, name: m.name, strength: m.strength, frequency: m.frequency, duration: "30 days", note: "", continued: true }));
    const all = [...kept, ...added];
    set("meds", all.length ? all : [blankLine(id)]);
  };

  const alertsById = useMemo(() => {
    const map = new Map<number, RxAlert[]>();
    for (const line of form.meds) map.set(line.id, rxAlerts(line, form.meds, patient));
    return map;
  }, [form.meds, patient]);
  const hasCritical = [...alertsById.values()].some((list) => list.some((a) => a.level === "critical"));

  const dxMatches = useMemo(() => {
    const q = dxQuery.trim().toLowerCase();
    if (!q) return [];
    return sampleIcd10.filter((d) => !form.diagnoses.some((x) => x.code === d.code) && (d.code.toLowerCase().startsWith(q) || d.label.toLowerCase().includes(q))).slice(0, 6);
  }, [dxQuery, form.diagnoses]);

  const addDx = (d: IcdRef) => {
    set("diagnoses", [...form.diagnoses, d]);
    setDxQuery("");
  };
  const toggleTest = (t: string) => set("investigations", form.investigations.includes(t) ? form.investigations.filter((x) => x !== t) : [...form.investigations, t]);

  const prescribed = form.meds.filter((m) => m.name.trim());
  const checks = [
    { ok: form.complaint.trim().length > 0, label: "Chief complaint recorded", step: 1 },
    { ok: n(v.systolic) > 0 && n(v.diastolic) > 0, label: "Blood pressure recorded", step: 0 },
    { ok: form.diagnoses.length > 0, label: "At least one diagnosis added", step: 3 },
    {
      ok: !hasCritical || (form.allergyOverride && form.overrideReason.trim().length >= 5),
      label: hasCritical ? "Allergy alert reviewed, with a reason" : "No allergy alerts on this prescription",
      step: 6,
    },
    { ok: form.approved, label: "Doctor has reviewed and approved", step: 6 },
  ];
  const canSign = checks.every((c) => c.ok);

  const saveNow = () => {
    try {
      sessionStorage.setItem(key, JSON.stringify(form));
      setSavedAt(now());
    } catch {
      setSavedAt(null);
    }
  };

  // Saves the signed consultation to the clinic record. The timeline and the patient's portal read it from there.
  const sign = async () => {
    if (saving) return;
    setSaving(true);
    setSignError(null);
    const durationText = form.durationValue ? `${form.durationValue} ${form.durationUnit}` : null;
    const primary = form.diagnoses[0];
    try {
      const res = await fetch(`/api/patients/${patient.id}/encounters`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          complaint: form.complaint,
          durationText,
          severity: form.severity,
          history: form.history,
          examination: form.examination,
          advice: form.advice,
          investigations: form.investigations,
          followUpOn: form.followUp || null,
          systolic: v.systolic,
          diastolic: v.diastolic,
          pulse: v.pulse,
          tempF: v.tempF,
          spo2: v.spo2,
          weightKg: v.weightKg,
          heightCm: v.heightCm,
          diagnoses: form.diagnoses.map((d) => ({ code: d.code, label: d.label })),
          medicines: prescribed.map((m) => ({ name: m.name, strength: m.strength, frequency: m.frequency, duration: m.duration, note: m.note, continued: m.continued })),
          language: form.language,
          instructions: form.instructions,
        }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string; signedAt?: string } | null;
      if (!res.ok || !data?.signedAt) {
        setSignError(data?.error ?? "The consultation could not be saved. Check it and try again.");
        return;
      }
      onSigned({
        date: data.signedAt.slice(0, 10),
        doctorId: "",
        doctorName,
        complaint: [form.complaint.trim(), durationText].filter(Boolean).join(" for "),
        diagnosis: form.diagnoses.map((d) => d.label).join("; "),
        icd: primary?.code ?? "",
        notes: [form.examination.trim(), form.advice.trim()].filter(Boolean).join(" ") || "No additional notes.",
        prescribed: prescribed.map((m) => `${m.name} ${m.strength} · ${m.frequency.split(" ")[0]}${m.duration ? ` · ${m.duration}` : ""}`),
      });
      setSignedAt(now());
      try {
        sessionStorage.removeItem(key);
      } catch {
        /* ignore */
      }
    } catch {
      setSignError("We could not reach the clinic record. Check your connection and try again. Nothing was lost.");
    } finally {
      setSaving(false);
    }
  };

  const steps: { id: StepId; title: string; short: string; done: boolean; alert?: boolean }[] = [
    { id: "vitals", title: "Vitals", short: "Vitals", done: n(v.systolic) > 0 && n(v.diastolic) > 0 },
    { id: "history", title: "Chief complaint and history", short: "Complaint", done: form.complaint.trim().length > 0 },
    { id: "exam", title: "Examination", short: "Examination", done: form.examination.trim().length > 0 },
    { id: "diagnosis", title: "Diagnosis", short: "Diagnosis", done: form.diagnoses.length > 0 },
    { id: "plan", title: "Plan", short: "Plan", done: !!(form.investigations.length || form.advice.trim() || form.referral.trim() || form.followUp) },
    { id: "rx", title: "Prescription", short: "Prescription", done: prescribed.length > 0, alert: hasCritical },
    { id: "review", title: "Review and sign", short: "Review", done: canSign },
  ];
  const current = steps[step];
  const isLast = step === steps.length - 1;

  const goTo = (i: number) => {
    setStep(i);
    bodyRef.current?.scrollTo({ top: 0 });
  };

  const showDraftBanner = !!storedDraft && !dirty && !draftHandled && !signedAt;

  // ---------- Step content ----------
  const stepContent: Record<StepId, ReactNode> = {
    vitals: (
      <div className="grid grid-cols-2 gap-gutter-md md:grid-cols-4">
        <div className="col-span-2 flex flex-col gap-1">
          <span className="font-label text-label-lg text-on-surface" id="bp-label">
            Blood pressure (mmHg)
          </span>
          <div className="flex items-center gap-2">
            <input aria-labelledby="bp-label" aria-label="Systolic" type="number" inputMode="numeric" value={v.systolic} onChange={(e) => setVital("systolic", e.target.value)} placeholder="Systolic" className={input} />
            <span className="text-title-lg text-on-surface-variant" aria-hidden="true">/</span>
            <input aria-label="Diastolic" type="number" inputMode="numeric" value={v.diastolic} onChange={(e) => setVital("diastolic", e.target.value)} placeholder="Diastolic" className={input} />
          </div>
          <FlagLine flag={bpFlag(n(v.systolic), n(v.diastolic))} />
        </div>
        <label className={label}>
          Pulse (bpm)
          <input type="number" inputMode="numeric" value={v.pulse} onChange={(e) => setVital("pulse", e.target.value)} placeholder="72" className={input} />
          <FlagLine flag={pulseFlag(n(v.pulse))} />
        </label>
        <label className={label}>
          Temperature (°F)
          <input type="number" inputMode="decimal" step="0.1" value={v.tempF} onChange={(e) => setVital("tempF", e.target.value)} placeholder="98.6" className={input} />
          <FlagLine flag={tempFlag(n(v.tempF))} />
        </label>
        <label className={label}>
          SpO₂ (%)
          <input type="number" inputMode="numeric" value={v.spo2} onChange={(e) => setVital("spo2", e.target.value)} placeholder="98" className={input} />
          <FlagLine flag={spo2Flag(n(v.spo2))} />
        </label>
        <label className={label}>
          Weight (kg)
          <input type="number" inputMode="decimal" step="0.1" value={v.weightKg} onChange={(e) => setVital("weightKg", e.target.value)} placeholder="70" className={input} />
          <span className="h-4" aria-hidden="true" />
        </label>
        <label className={label}>
          Height (cm)
          <input type="number" inputMode="numeric" value={v.heightCm} onChange={(e) => setVital("heightCm", e.target.value)} placeholder="170" className={input} />
          <span className="h-4" aria-hidden="true" />
        </label>
        <div className="flex flex-col gap-1 rounded-sm bg-surface-container-low px-gutter-md py-2">
          <span className="font-label text-label-md text-on-surface-variant">BMI (calculated)</span>
          <span className="font-title text-title-lg tabular-nums text-on-surface">{bmiValue ? bmiValue.toFixed(1) : "–"}</span>
          <FlagLine flag={bmiCategory(bmiValue)} />
        </div>
      </div>
    ),

    history: (
      <div className="flex flex-col gap-gutter-md">
        <label className={label}>
          Chief complaint
          <input value={form.complaint} onChange={(e) => set("complaint", e.target.value)} placeholder="e.g. Headache and dizziness" className={input} />
        </label>
        <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-lg text-on-surface" id="dur-label">
              Duration
            </span>
            <div className="flex gap-2">
              <input aria-labelledby="dur-label" type="number" min={0} value={form.durationValue} onChange={(e) => set("durationValue", e.target.value)} placeholder="3" className={`${input} max-w-[110px]`} />
              <select aria-label="Duration unit" value={form.durationUnit} onChange={(e) => set("durationUnit", e.target.value as FormState["durationUnit"])} className={input}>
                <option value="hours">hours</option>
                <option value="days">days</option>
                <option value="weeks">weeks</option>
                <option value="months">months</option>
              </select>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-lg text-on-surface">Severity</span>
            <div role="group" aria-label="Severity" className="flex flex-wrap gap-gutter-sm">
              {(["mild", "moderate", "severe"] as const).map((s) => (
                <button key={s} type="button" aria-pressed={form.severity === s} onClick={() => set("severity", form.severity === s ? "" : s)} className={chip(form.severity === s)}>
                  {s[0].toUpperCase() + s.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>
        <label className={label}>
          History of present illness
          <textarea rows={4} value={form.history} onChange={(e) => set("history", e.target.value)} placeholder="Onset, pattern, what makes it better or worse, related symptoms" className={`${input} resize-y`} />
        </label>
      </div>
    ),

    exam: (
      <label className={label}>
        Examination findings
        <textarea rows={6} value={form.examination} onChange={(e) => set("examination", e.target.value)} placeholder="General examination, systemic findings" className={`${input} resize-y`} />
      </label>
    ),

    diagnosis: (
      <div className="flex flex-col gap-gutter-md">
        <p className="font-body text-body-sm text-on-surface-variant">Search the sample ICD-10 list. The first diagnosis is treated as primary.</p>
        {form.diagnoses.length > 0 && (
          <ul className="flex flex-wrap gap-gutter-sm">
            {form.diagnoses.map((d, i) => (
              <li key={d.code + d.label} className="flex items-center gap-2 rounded-full border border-outline-variant bg-background py-1 pl-3 pr-1">
                {i === 0 && <Badge tone="info">Primary</Badge>}
                <span className="font-mono text-mono-md text-primary">{d.code || "No code"}</span>
                <span className="font-body text-body-sm text-on-surface">{d.label}</span>
                <button
                  type="button"
                  aria-label={`Remove ${d.label}`}
                  onClick={() => set("diagnoses", form.diagnoses.filter((x) => x !== d))}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container"
                >
                  <Icon name="close" className="text-title-md" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div>
          <label className="flex items-center gap-2 rounded-sm border border-outline bg-surface px-gutter-md focus-within:border-emerald focus-within:ring-[3px] focus-within:ring-emerald/20">
            <Icon name="search" className="text-title-md text-on-surface-variant" />
            <span className="sr-only">Search diagnosis</span>
            <input
              value={dxQuery}
              onChange={(e) => setDxQuery(e.target.value)}
              placeholder="Type a condition or ICD-10 code, e.g. hypertension or I10"
              className="w-full border-0 bg-transparent py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:ring-0"
            />
          </label>
          {dxQuery.trim() && (
            <ul className="mt-1 overflow-hidden rounded-sm border border-outline-variant bg-surface shadow-lg" aria-label="Diagnosis suggestions">
              {dxMatches.map((d) => (
                <li key={d.code}>
                  <button type="button" onClick={() => addDx(d)} className="flex w-full items-center gap-gutter-md px-gutter-md py-2 text-left hover:bg-surface-container-low">
                    <span className="w-14 font-mono text-mono-md text-primary">{d.code}</span>
                    <span className="font-body text-body-md text-on-surface">{d.label}</span>
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => addDx({ code: "", label: dxQuery.trim() })}
                  className="flex w-full items-center gap-gutter-md border-t border-outline-variant px-gutter-md py-2 text-left font-body text-body-md text-on-surface-variant hover:bg-surface-container-low"
                >
                  <Icon name="add" className="text-title-md" />
                  Add &ldquo;{dxQuery.trim()}&rdquo; without a code
                </button>
              </li>
            </ul>
          )}
        </div>
      </div>
    ),

    plan: (
      <div className="flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-sm">
          <span className="font-label text-label-lg text-on-surface">Investigations</span>
          <div role="group" aria-label="Investigations" className="flex flex-wrap gap-gutter-sm">
            {[...commonInvestigations, ...form.investigations.filter((t) => !commonInvestigations.includes(t))].map((t) => (
              <button key={t} type="button" aria-pressed={form.investigations.includes(t)} onClick={() => toggleTest(t)} className={chip(form.investigations.includes(t))}>
                {t}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input aria-label="Other investigation" value={customTest} onChange={(e) => setCustomTest(e.target.value)} placeholder="Other test" className={`${input} max-w-xs`} />
            <button
              type="button"
              disabled={!customTest.trim()}
              onClick={() => {
                if (!form.investigations.includes(customTest.trim())) toggleTest(customTest.trim());
                setCustomTest("");
              }}
              className="rounded-sm border border-outline-variant bg-surface px-gutter-md font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
            >
              Add
            </button>
          </div>
        </div>
        <label className={label}>
          Advice
          <textarea rows={2} value={form.advice} onChange={(e) => set("advice", e.target.value)} placeholder="Lifestyle, diet, warning signs to watch for" className={`${input} resize-y`} />
        </label>
        <label className={label}>
          Referral (optional)
          <input value={form.referral} onChange={(e) => set("referral", e.target.value)} placeholder="e.g. Cardiology, for stress test" className={input} />
        </label>
        <div className="flex flex-col gap-gutter-sm">
          <span className="font-label text-label-lg text-on-surface">Follow-up</span>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            {[
              { l: "3 days", d: 3 },
              { l: "1 week", d: 7 },
              { l: "2 weeks", d: 14 },
              { l: "1 month", d: 30 },
              { l: "3 months", d: 90 },
            ].map((o) => {
              const date = addDays(today, o.d);
              return (
                <button key={o.l} type="button" aria-pressed={form.followUp === date} onClick={() => set("followUp", form.followUp === date ? "" : date)} className={chip(form.followUp === date)}>
                  {o.l}
                </button>
              );
            })}
            <input aria-label="Follow-up date" type="date" min={today} value={form.followUp} onChange={(e) => set("followUp", e.target.value)} className={`${input} max-w-[180px]`} />
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">
            {form.followUp ? `Follow-up on ${fmtDate(form.followUp)}. A reminder can be sent once messaging is connected.` : "No follow-up scheduled."}
          </p>
        </div>
      </div>
    ),

    rx: (
      <div className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <p className="font-body text-body-sm text-on-surface-variant">Safety checks use a small sample drug list for now.</p>
          <div className="flex flex-wrap gap-gutter-sm">
            {patient.medications.length > 0 && (
              <button type="button" onClick={continueCurrent} className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                <Icon name="replay" className="text-title-md" />
                Continue current medicines
              </button>
            )}
            <button type="button" onClick={addLine} className="inline-flex items-center gap-1.5 rounded-full border border-primary bg-surface px-gutter-md py-1.5 font-label text-label-lg text-primary hover:bg-soft-mint">
              <Icon name="add" className="text-title-md" />
              Add medicine
            </button>
          </div>
        </div>
        <datalist id="drug-options">
          {sampleDrugs.map((d) => (
            <option key={d.name} value={d.name} />
          ))}
        </datalist>
        {form.meds.map((m, index) => {
          const drug = findDrug(m.name);
          const alerts = alertsById.get(m.id) ?? [];
          const critical = alerts.some((a) => a.level === "critical");
          return (
            <div key={m.id} className={`flex flex-col gap-gutter-sm rounded-md border p-gutter-md ${critical ? "border-error bg-error-container/20" : "border-outline-variant bg-background"}`}>
              <div className="flex items-center justify-between">
                <p className={subLabel}>
                  Medicine {index + 1}
                  {m.continued && (
                    <span className="ml-2">
                      <Badge tone="info">Continuing</Badge>
                    </span>
                  )}
                  {drug && <span className="ml-2 font-body text-body-sm">{drug.drugClass}</span>}
                </p>
                <button
                  type="button"
                  onClick={() => removeLine(m.id)}
                  aria-label={`Remove medicine ${index + 1}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-sm text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                >
                  <Icon name="delete" className="text-title-md" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-gutter-sm md:grid-cols-12">
                <label className={`${label} md:col-span-6`}>
                  <span className={subLabel}>Name</span>
                  <input list="drug-options" value={m.name} onChange={(e) => updateLine(m.id, { name: e.target.value, continued: false })} placeholder="Start typing a medicine" className={input} />
                </label>
                <label className={`${label} md:col-span-3`}>
                  <span className={subLabel}>Strength</span>
                  {drug ? (
                    <select value={m.strength} onChange={(e) => updateLine(m.id, { strength: e.target.value })} className={input}>
                      <option value="">Select</option>
                      {[...new Set([...drug.strengths, ...(m.strength ? [m.strength] : [])])].map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input value={m.strength} onChange={(e) => updateLine(m.id, { strength: e.target.value })} placeholder="e.g. 40 mg" className={input} />
                  )}
                </label>
                <label className={`${label} md:col-span-3`}>
                  <span className={subLabel}>Duration</span>
                  <input value={m.duration} onChange={(e) => updateLine(m.id, { duration: e.target.value })} placeholder="e.g. 30 days" className={input} />
                </label>
                <label className={`${label} md:col-span-5`}>
                  <span className={subLabel}>Frequency</span>
                  <select value={m.frequency} onChange={(e) => updateLine(m.id, { frequency: e.target.value })} className={input}>
                    {frequencies.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </label>
                <label className={`${label} md:col-span-7`}>
                  <span className={subLabel}>Instructions for this medicine</span>
                  <input value={m.note} onChange={(e) => updateLine(m.id, { note: e.target.value })} placeholder="e.g. After food" className={input} />
                </label>
              </div>
              {alerts.length > 0 && (
                <ul className="flex flex-col gap-1.5">
                  {alerts.map((a) => (
                    <li key={a.text} role={a.level === "critical" ? "alert" : undefined} className={`flex items-start gap-2 rounded-sm px-gutter-md py-2 font-body text-body-sm ${alertStyle[a.level].box}`}>
                      <Icon name={alertStyle[a.level].icon} className="mt-0.5 text-title-md" />
                      <span>{a.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
        <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-3">
          <label className={label}>
            Instructions language
            <select value={form.language} onChange={(e) => set("language", e.target.value)} className={input}>
              {instructionLanguages.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label className={`${label} md:col-span-2`}>
            Instructions for the patient
            <textarea rows={2} value={form.instructions} onChange={(e) => set("instructions", e.target.value)} placeholder="Printed on the prescription, in the language selected" className={`${input} resize-y`} />
          </label>
        </div>
      </div>
    ),

    review: (
      <div className="flex flex-col gap-gutter-md">
        <ul className="flex flex-col gap-1.5">
          {checks.map((c) => (
            <li key={c.label} className="flex items-center justify-between gap-gutter-md">
              <span className={`flex items-center gap-2 font-body text-body-md ${c.ok ? "text-on-surface" : "text-on-surface-variant"}`}>
                <Icon name={c.ok ? "check_circle" : "radio_button_unchecked"} className={`text-title-md ${c.ok ? "text-success" : ""}`} />
                {c.label}
                <span className="sr-only">{c.ok ? "(done)" : "(not done)"}</span>
              </span>
              {!c.ok && c.label !== "Doctor has reviewed and approved" && !c.label.startsWith("Allergy alert reviewed") && (
                <button type="button" onClick={() => goTo(c.step)} className="font-label text-label-md text-primary underline underline-offset-4">
                  Go to step
                </button>
              )}
            </li>
          ))}
        </ul>

        {hasCritical && (
          <div className="flex flex-col gap-gutter-sm rounded-md border border-error bg-error-container/40 p-gutter-md">
            <label className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
              <input type="checkbox" checked={form.allergyOverride} onChange={(e) => set("allergyOverride", e.target.checked)} className="mt-1 h-4 w-4 rounded-sm border-outline text-primary focus:ring-[3px] focus:ring-emerald/20" />
              I have reviewed the allergy alert and still want to prescribe this medicine.
            </label>
            {form.allergyOverride && (
              <label className={label}>
                Reason (saved in the audit log)
                <input value={form.overrideReason} onChange={(e) => set("overrideReason", e.target.value)} placeholder="e.g. Previous reaction was mild; patient tolerated it in 2024" className={input} />
              </label>
            )}
          </div>
        )}

        <dl className="grid grid-cols-1 gap-gutter-sm rounded-md border border-outline-variant bg-background p-gutter-md font-body text-body-sm text-on-surface md:grid-cols-2">
          {[
            ["Vitals", n(v.systolic) ? `BP ${v.systolic}/${v.diastolic}${v.pulse ? ` · Pulse ${v.pulse}` : ""}${v.tempF ? ` · ${v.tempF} °F` : ""}${v.spo2 ? ` · SpO₂ ${v.spo2}%` : ""}` : "Not recorded"],
            ["Complaint", form.complaint ? `${form.complaint}${form.durationValue ? `, ${form.durationValue} ${form.durationUnit}` : ""}` : "Not recorded"],
            ["Diagnosis", form.diagnoses.length ? form.diagnoses.map((d) => `${d.label}${d.code ? ` (${d.code})` : ""}`).join("; ") : "None yet"],
            ["Medicines", prescribed.length ? prescribed.map((m) => `${m.name} ${m.strength}`).join(", ") : "None"],
            ["Tests", form.investigations.length ? form.investigations.join(", ") : "None"],
            ["Follow-up", form.followUp ? fmtDate(form.followUp) : "None"],
          ].map(([k, val]) => (
            <div key={k}>
              <dt className="font-label text-label-md text-on-surface-variant">{k}</dt>
              <dd>{val}</dd>
            </div>
          ))}
        </dl>

        <label className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
          <input type="checkbox" checked={form.approved} onChange={(e) => set("approved", e.target.checked)} className="mt-1 h-4 w-4 rounded-sm border-outline text-primary focus:ring-[3px] focus:ring-emerald/20" />
          <span>
            I, {doctorName}, have reviewed this consultation for {patient.name} and approve it. The doctor remains responsible for all clinical decisions.
          </span>
        </label>
      </div>
    ),
  };

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-on-surface/50 md:items-center md:p-gutter-lg">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="consult-title"
        className="saas-shadow flex h-full w-full flex-col overflow-hidden bg-surface md:h-[90vh] md:max-w-4xl md:rounded-xl md:border md:border-outline-variant"
      >
        {/* Header */}
        <header className="flex items-start justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
          <div className="min-w-0">
            <h2 id="consult-title" ref={titleRef} tabIndex={-1} className="font-title text-title-lg text-on-surface outline-none">
              New consultation
            </h2>
            <p className="flex flex-wrap items-center gap-x-gutter-sm gap-y-1 font-body text-body-sm text-on-surface-variant">
              <span>
                {patient.name} · {patient.age !== null ? `${patient.age} y` : "Age not recorded"} · {sexLabel(patient.sex)} · {doctorName}
              </span>
              {patient.allergies.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-error-container px-2 py-0.5 font-label text-label-md text-on-error-container">
                  <Icon name="warning" className="text-[14px]" />
                  Allergy: {patient.allergies.map((a) => a.substance).join(", ")}
                </span>
              )}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close consultation" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-surface-container-low text-on-surface hover:bg-surface-container">
            <Icon name="close" className="text-title-lg" />
          </button>
        </header>

        {signedAt ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-gutter-md overflow-y-auto p-gutter-xl text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success-container text-on-success-container">
              <Icon name="verified" className="text-headline-md" />
            </span>
            <h3 className="font-headline text-headline-md text-on-surface">Consultation signed</h3>
            <p className="max-w-md font-body text-body-md text-on-surface-variant">
              Signed by {doctorName} at {signedAt}. It now appears at the top of {patient.name.split(" ")[0]}&apos;s timeline. Later changes are added as an addendum.
            </p>
            <p className="max-w-md font-body text-body-sm text-on-surface-variant">Saving to the clinic record and the printable prescription PDF connect with the backend.</p>
            <div className="flex flex-wrap justify-center gap-gutter-sm">
              <button type="button" disabled title="Connects with the backend" className="inline-flex items-center gap-2 rounded-full border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface disabled:opacity-50">
                <Icon name="print" className="text-title-md" />
                Print prescription
              </button>
              <button type="button" onClick={onClose} className="rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Stepper */}
            <nav aria-label="Consultation steps" className="border-b border-outline-variant bg-background">
              <ol className="flex gap-1 overflow-x-auto px-gutter-md py-gutter-sm">
                {steps.map((s, i) => {
                  const active = i === step;
                  return (
                    <li key={s.id} className="shrink-0">
                      <button
                        type="button"
                        onClick={() => goTo(i)}
                        aria-current={active ? "step" : undefined}
                        className={`flex items-center gap-1.5 rounded-full px-gutter-sm py-1.5 font-label text-label-md transition-colors duration-state-change ${
                          active ? "bg-primary text-on-primary" : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${
                            s.alert ? "bg-error text-on-error" : s.done ? "bg-success text-on-success" : active ? "bg-on-primary/20" : "bg-surface-container-high text-on-surface"
                          }`}
                          aria-hidden="true"
                        >
                          {s.alert ? "!" : s.done ? <Icon name="check" className="text-[14px]" /> : i + 1}
                        </span>
                        {s.short}
                        <span className="sr-only">{s.alert ? " (has an allergy alert)" : s.done ? " (done)" : ""}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>

            {/* Body */}
            <div ref={bodyRef} className="flex-1 overflow-y-auto px-gutter-lg py-gutter-lg">
              {showDraftBanner && (
                <div role="status" className="mb-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md rounded-md border border-outline-variant bg-soft-mint px-gutter-lg py-gutter-md">
                  <p className="flex items-center gap-2 font-body text-body-md text-on-soft-mint">
                    <Icon name="history" className="text-title-md" />
                    An unsigned draft for this patient was found in this browser tab.
                  </p>
                  <div className="flex gap-gutter-sm">
                    <button type="button" onClick={restoreDraft} className="rounded-full bg-primary px-gutter-md py-1.5 font-label text-label-lg text-on-primary">
                      Restore draft
                    </button>
                    <button type="button" onClick={discardDraft} className="rounded-full border border-outline-variant bg-surface px-gutter-md py-1.5 font-label text-label-lg text-on-surface">
                      Start fresh
                    </button>
                  </div>
                </div>
              )}
              <p className="font-label text-label-md text-on-surface-variant">
                Step {step + 1} of {steps.length}
              </p>
              <h3 className="mb-gutter-lg font-headline text-headline-md text-on-surface">{current.title}</h3>
              {stepContent[current.id]}
            </div>

            {/* Footer */}
            <footer className="flex flex-col gap-gutter-sm border-t border-outline-variant px-gutter-lg py-gutter-md sm:flex-row sm:items-center sm:justify-between">
              <p className={`font-body text-body-sm ${signError ? "text-error" : "text-on-surface-variant"}`} role={signError ? "alert" : undefined} aria-live="polite">
                {signError ?? (savedAt ? `Draft saved in this tab at ${savedAt}` : "Changes save automatically in this browser tab.")}
              </p>
              <div className="flex items-center gap-gutter-sm">
                <button type="button" onClick={saveNow} className="hidden rounded-sm px-gutter-md py-2.5 font-label text-label-lg text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface md:inline-flex">
                  Save draft
                </button>
                <button
                  type="button"
                  onClick={() => goTo(step - 1)}
                  disabled={step === 0}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-40 sm:flex-none"
                >
                  <Icon name="arrow_back" className="text-title-md" />
                  Back
                </button>
                {isLast ? (
                  <button
                    type="button"
                    onClick={sign}
                    disabled={!canSign || saving}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                  >
                    <Icon name="draw" className="text-title-md" />
                    {prescribed.length ? "Sign and finish" : "Sign consultation"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => goTo(step + 1)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover sm:flex-none"
                  >
                    <span className="sm:hidden">Next</span>
                    <span className="hidden sm:inline">Next: {steps[step + 1].short}</span>
                    <Icon name="arrow_forward" className="text-title-md" />
                  </button>
                )}
              </div>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
