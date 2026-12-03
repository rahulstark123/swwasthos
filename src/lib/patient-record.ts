import "server-only";
import { db } from "@/lib/db";
import { ageFrom } from "@/lib/patient-data";
import type { Allergy, LabSeries, Medication, PatientDocument, Problem, VitalsReading, Patient } from "@/lib/mock-data";

const SEX: Record<string, Patient["sex"]> = { MALE: "M", FEMALE: "F", OTHER: "O", UNKNOWN: "" };
const SEVERITY: Record<string, Allergy["severity"]> = { MILD: "mild", MODERATE: "moderate", SEVERE: "severe" };
const PROBLEM: Record<string, Problem["status"]> = { ACTIVE: "active", CONTROLLED: "controlled", RESOLVED: "resolved" };
const DOCUMENT: Record<string, PatientDocument["kind"]> = {
  LAB_REPORT: "Lab report",
  IMAGING: "Imaging",
  REFERRAL_LETTER: "Referral letter",
  PRESCRIPTION: "Prescription",
  OTHER: "Other",
};

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const clock = (d: Date) => d.toISOString().slice(11, 16);
const num = (v: { toString(): string } | null | undefined) => (v === null || v === undefined ? 0 : Number(v.toString()));

/**
 * One patient's record from the database, in the shape the patient page shows. Only the parts the
 * app stores so far are filled in: identity, allergies, problems, medicines, and any vitals, labs and
 * documents. Consultations and the audit log are not stored yet, so those stay empty.
 */
export async function getPatientRecord(workspaceId: number, patientId: string): Promise<Patient | null> {
  const p = await db.patient.findFirst({
    where: { id: patientId, workspaceId },
    include: {
      allergies: { orderBy: { recordedAt: "asc" } },
      problems: { orderBy: { name: "asc" } },
      medications: { orderBy: { startedOn: "desc" } },
      vitals: { orderBy: { recordedAt: "asc" }, take: 200 },
      labResults: { orderBy: { takenAt: "asc" } },
      documents: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!p) return null;

  const allergies: Allergy[] = p.allergies.map((a) => ({
    substance: a.substance,
    reaction: a.reaction ?? "",
    severity: SEVERITY[a.severity] ?? "mild",
  }));
  const problems: Problem[] = p.problems.map((c) => ({
    name: c.name,
    icd: c.icdCode ?? "",
    since: c.since ?? "",
    status: PROBLEM[c.status] ?? "active",
  }));
  const medications: Medication[] = p.medications.map((m) => ({
    name: m.name,
    strength: m.strength ?? "",
    frequency: m.frequency ?? "",
    since: m.startedOn ? isoDay(m.startedOn) : "",
    prescribedBy: "",
  }));
  const vitals: VitalsReading[] = p.vitals.map((v) => ({
    date: isoDay(v.recordedAt),
    time: clock(v.recordedAt),
    systolic: v.systolic ?? 0,
    diastolic: v.diastolic ?? 0,
    pulse: v.pulse ?? 0,
    tempF: num(v.temperatureF),
    spo2: v.spo2 ?? 0,
    weightKg: num(v.weightKg),
    heightCm: num(v.heightCm),
  }));

  const labsByTest = new Map<string, LabSeries>();
  for (const r of p.labResults) {
    let series = labsByTest.get(r.test);
    if (!series) {
      series = { test: r.test, unit: r.unit ?? "", low: num(r.refLow), high: num(r.refHigh), results: [] };
      labsByTest.set(r.test, series);
    }
    series.results.push({ date: isoDay(r.takenAt), value: num(r.value) });
  }

  const documents: PatientDocument[] = p.documents.map((d) => ({
    name: d.name,
    kind: DOCUMENT[d.kind] ?? "Other",
    date: isoDay(d.createdAt),
    size: d.sizeBytes < 1024 * 1024 ? `${Math.max(1, Math.round(d.sizeBytes / 1024))} KB` : `${(d.sizeBytes / (1024 * 1024)).toFixed(1)} MB`,
  }));

  return {
    id: p.id,
    mrn: p.mrn,
    portalCode: p.portalCode ?? "",
    name: p.fullName,
    dob: p.dateOfBirth ? isoDay(p.dateOfBirth) : "",
    age: ageFrom(p.dateOfBirth),
    sex: SEX[p.sex] ?? "",
    email: p.email ?? "",
    phone: p.phone ?? "",
    bloodGroup: p.bloodGroup ?? "",
    emergencyContact: { name: p.emergencyName ?? "", relation: p.emergencyRelation ?? "", phone: p.emergencyPhone ?? "" },
    allergies,
    problems,
    medications,
    vitals,
    labs: [...labsByTest.values()],
    documents,
    audit: [],
    lastVisit: "",
    nextFollowUp: null,
    visits: [],
  };
}
