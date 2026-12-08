import "server-only";
import { db } from "@/lib/db";

/**
 * Saves a signed consultation: the complaint and notes, the vitals taken, the diagnoses and the prescription.
 * Once saved it shows on the patient's timeline and in the patient portal (prescriptions and visits).
 */

export type SignEncounterInput = {
  complaint: string;
  durationText: string | null;
  severity: string | null;
  history: string;
  examination: string;
  advice: string;
  investigations: string[];
  followUpOn: string | null; // YYYY-MM-DD
  vitals: { systolic: number | null; diastolic: number | null; pulse: number | null; tempF: number | null; spo2: number | null; weightKg: number | null; heightCm: number | null };
  diagnoses: { code: string; label: string }[];
  medicines: { name: string; strength: string; frequency: string; duration: string; note: string; continued: boolean }[];
  language: string;
  instructions: string;
};

export type SignEncounterResult = { ok: true; id: string; signedAt: string } | { ok: false; status: 400 | 404; error: string };

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const bad = (error: string): SignEncounterResult => ({ ok: false, status: 400, error });

/** Checks the consultation before it is saved. Returns an error message, or null when it is fine. */
function problemWith(input: SignEncounterInput): string | null {
  if (!input.complaint.trim()) return "Add the chief complaint before signing.";
  if (input.complaint.length > 500) return "Keep the chief complaint to 500 characters or fewer.";
  if (input.diagnoses.length === 0 || input.diagnoses.some((d) => !d.label.trim())) return "Add at least one diagnosis before signing.";
  const { systolic, diastolic, pulse, tempF, spo2, weightKg, heightCm } = input.vitals;
  if (systolic === null || diastolic === null) return "Record the blood pressure before signing.";
  if (systolic < 60 || systolic > 260 || diastolic < 30 || diastolic > 160 || diastolic >= systolic) return "Check the blood pressure reading.";
  if (pulse !== null && (pulse < 20 || pulse > 250)) return "Check the pulse reading.";
  if (tempF !== null && (tempF < 90 || tempF > 110)) return "Check the temperature reading.";
  if (spo2 !== null && (spo2 < 50 || spo2 > 100)) return "Check the SpO₂ reading.";
  if (weightKg !== null && (weightKg < 1 || weightKg > 400)) return "Check the weight reading.";
  if (heightCm !== null && (heightCm < 30 || heightCm > 250)) return "Check the height reading.";
  if (input.followUpOn && !ISO_DATE.test(input.followUpOn)) return "Choose a valid follow-up date.";
  if (input.medicines.length > 30) return "Keep the prescription to 30 medicines or fewer.";
  if (input.medicines.some((m) => !m.name.trim() || !m.frequency.trim())) return "Each medicine needs a name and how often to take it.";
  return null;
}

export async function signEncounter(workspaceId: number, patientId: string, doctorId: string, input: SignEncounterInput): Promise<SignEncounterResult> {
  const patient = await db.patient.findFirst({ where: { id: patientId, workspaceId }, select: { id: true } });
  if (!patient) return { ok: false, status: 404, error: "That patient could not be found." };

  const problem = problemWith(input);
  if (problem) return bad(problem);

  const now = new Date();
  const v = input.vitals;
  const created = await db.encounter.create({
    data: {
      workspaceId,
      patientId,
      doctorId,
      mode: "IN_CLINIC",
      status: "SIGNED",
      signedAt: now,
      chiefComplaint: input.complaint.trim(),
      durationText: input.durationText,
      severity: input.severity,
      history: input.history.trim() || null,
      examination: input.examination.trim() || null,
      advice: input.advice.trim() || null,
      investigations: input.investigations,
      followUpOn: input.followUpOn ? new Date(`${input.followUpOn}T00:00:00Z`) : null,
      diagnoses: {
        create: input.diagnoses.map((d, i) => ({
          workspaceId,
          icdCode: d.code || null,
          label: d.label.trim(),
          isPrimary: i === 0,
          position: i,
        })),
      },
      vitals: {
        create: {
          workspaceId,
          patientId,
          recordedAt: now,
          systolic: v.systolic,
          diastolic: v.diastolic,
          pulse: v.pulse,
          temperatureF: v.tempF,
          spo2: v.spo2,
          weightKg: v.weightKg,
          heightCm: v.heightCm,
        },
      },
      prescription:
        input.medicines.length > 0
          ? {
              create: {
                workspaceId,
                language: input.language || "English",
                instructions: input.instructions.trim() || null,
                items: {
                  create: input.medicines.map((m, i) => ({
                    workspaceId,
                    drugName: m.name.trim(),
                    strength: m.strength.trim() || null,
                    frequency: m.frequency.trim(),
                    duration: m.duration.trim() || null,
                    note: m.note.trim() || null,
                    continued: m.continued,
                    position: i,
                  })),
                },
              },
            }
          : undefined,
    },
    select: { id: true, signedAt: true },
  });

  return { ok: true, id: created.id, signedAt: (created.signedAt ?? now).toISOString() };
}
