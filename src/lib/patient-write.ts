import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { newPatientCode } from "@/lib/patient-code";

/** Everything needed to create a patient record. Values are already validated and normalised. */
export type NewPatient = {
  workspaceId: number;
  fullName: string;
  dateOfBirth: Date | null;
  sex: "FEMALE" | "MALE" | "OTHER" | "UNKNOWN";
  phone: string | null; // E.164
  email: string | null;
  bloodGroup: string | null;
  emergency: { name: string; relation: string; phone: string } | null;
  allergies: string[];
  conditions: string[];
};

export type PatientRef = { id: string; mrn: string; fullName: string };

/** A patient in this clinic with the same phone or email, if there is one. */
export async function findPatientByContact(workspaceId: number, phone: string | null, email: string | null): Promise<PatientRef | null> {
  if (!phone && !email) return null;
  const match = await db.patient.findFirst({
    where: {
      workspaceId,
      OR: [...(phone ? [{ phone }] : []), ...(email ? [{ email: { equals: email, mode: "insensitive" as const } }] : [])],
    },
    select: { id: true, mrn: true, fullName: true },
    orderBy: { createdAt: "asc" },
  });
  return match;
}

/** The next medical record number for the clinic, e.g. SW-000125. */
async function nextMrn(workspaceId: number): Promise<string> {
  const last = await db.patient.findFirst({
    where: { workspaceId },
    orderBy: { mrn: "desc" },
    select: { mrn: true },
  });
  const digits = last ? Number(last.mrn.replace(/\D/g, "")) : 0;
  return `SW-${String((Number.isFinite(digits) ? digits : 0) + 1).padStart(6, "0")}`;
}

/**
 * Creates the patient with their allergies and conditions. If two people register at the same moment
 * and get the same number, the database refuses one; that attempt is retried with the next number.
 */
export async function createPatient(input: NewPatient): Promise<PatientRef> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const mrn = await nextMrn(input.workspaceId);
      return await db.patient.create({
        data: {
          workspaceId: input.workspaceId,
          mrn,
          portalCode: newPatientCode(),
          fullName: input.fullName,
          dateOfBirth: input.dateOfBirth,
          sex: input.sex,
          phone: input.phone,
          email: input.email,
          bloodGroup: input.bloodGroup,
          emergencyName: input.emergency?.name ?? null,
          emergencyRelation: input.emergency?.relation ?? null,
          emergencyPhone: input.emergency?.phone ?? null,
          allergies: {
            create: input.allergies.map((substance) => ({ workspaceId: input.workspaceId, substance, severity: "MODERATE" as const })),
          },
          problems: {
            create: input.conditions.map((name) => ({ workspaceId: input.workspaceId, name, status: "ACTIVE" as const })),
          },
        },
        select: { id: true, mrn: true, fullName: true },
      });
    } catch (err) {
      const duplicateNumber = err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
      if (!duplicateNumber || attempt === 2) throw err;
    }
  }
  throw new Error("Could not create the patient record.");
}
