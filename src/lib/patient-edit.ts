import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { phoneToStore, validateRegisterPatient, type RegisterPatientInput } from "@/lib/patient-form";
import { findPatientByContact } from "@/lib/patient-write";

type Failure = { ok: false; status: 400 | 404 | 409; error: string; fieldErrors?: Record<string, string> };

const UUID_LIKE = /^[0-9a-f-]{36}$/i;

/**
 * Changes a patient's details: name, date of birth, sex, contact, blood group and emergency contact. Allergies and
 * long-term conditions are edited from the record itself, so they are not changed here.
 */
export async function updatePatient(workspaceId: number, id: string, input: RegisterPatientInput): Promise<{ ok: true } | Failure> {
  if (!UUID_LIKE.test(id)) return { ok: false, status: 404, error: "That patient could not be found." };

  const fieldErrors = validateRegisterPatient({ ...input, allergies: "", conditions: "" });
  if (Object.keys(fieldErrors).length > 0) return { ok: false, status: 400, error: "Some details need fixing.", fieldErrors };

  const current = await db.patient.findFirst({ where: { id, workspaceId }, select: { id: true } });
  if (!current) return { ok: false, status: 404, error: "That patient could not be found." };

  const phone = phoneToStore(input.phoneCountry, input.phone);
  const email = input.email ? input.email.toLowerCase() : null;
  const duplicate = await findPatientByContact(workspaceId, phone, email);
  if (duplicate && duplicate.id !== id) {
    return { ok: false, status: 409, error: `${duplicate.fullName} (${duplicate.mrn}) already has this phone number or email.` };
  }

  const emergencyName = input.emergencyName.trim();
  await db.patient.update({
    where: { id },
    data: {
      fullName: input.fullName.trim(),
      dateOfBirth: input.dateOfBirth ? new Date(`${input.dateOfBirth}T00:00:00Z`) : null,
      sex: input.sex as "FEMALE" | "MALE" | "OTHER" | "UNKNOWN",
      phone,
      email,
      bloodGroup: input.bloodGroup || null,
      emergencyName: emergencyName || null,
      emergencyRelation: input.emergencyRelation.trim() || null,
      emergencyPhone: emergencyName ? phoneToStore(input.emergencyPhoneCountry, input.emergencyPhone) : null,
    },
  });
  return { ok: true };
}

/**
 * Deletes a patient who has no visits, consultations or bills. Anyone with history is kept, so the clinic's records
 * stay complete. The clinic can still change the details.
 */
export async function deletePatient(workspaceId: number, id: string): Promise<{ ok: true } | Failure> {
  if (!UUID_LIKE.test(id)) return { ok: false, status: 404, error: "That patient could not be found." };

  const patient = await db.patient.findFirst({
    where: { id, workspaceId },
    select: { _count: { select: { appointments: true, encounters: true, invoices: true, queueEntries: true } } },
  });
  if (!patient) return { ok: false, status: 404, error: "That patient could not be found." };

  const history = patient._count.appointments + patient._count.encounters + patient._count.invoices + patient._count.queueEntries;
  if (history > 0) {
    return {
      ok: false,
      status: 409,
      error: "This patient has visits or bills on record, so their record must be kept and cannot be deleted. You can still edit their details.",
    };
  }

  try {
    await db.patient.deleteMany({ where: { id, workspaceId } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
      return { ok: false, status: 409, error: "This record is linked to other information, so it cannot be deleted." };
    }
    throw err;
  }
  return { ok: true };
}
