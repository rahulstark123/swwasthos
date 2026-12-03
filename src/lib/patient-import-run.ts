import "server-only";
import { createPatient, findPatientByContact } from "@/lib/patient-write";
import { BLOOD_GROUP_CHOICES, parseList, phoneToStore, validateRegisterPatient, type RegisterPatientInput } from "@/lib/patient-form";
import { parseImportDate, parseImportSex } from "@/lib/patient-import";
import { DEFAULT_COUNTRY } from "@/lib/phone";
import { patientRoom } from "@/lib/billing/capacity";

export type ImportLineResult = {
  line: number;
  name: string;
  status: "ready" | "imported" | "duplicate" | "error";
  message: string;
};

export type ImportSummary = {
  results: ImportLineResult[];
  ready: number;
  imported: number;
  duplicate: number;
  error: number;
};

const text = (v: unknown) => (typeof v === "string" ? v : "");

/**
 * Checks each pasted or uploaded row with the same rules as the register form. With commit false
 * nothing is saved and every good row is reported as ready. With commit true the good rows are saved.
 * A row is a duplicate when its phone or email is already in the clinic, or appears earlier in the file.
 * Phone numbers without a country code are read as India (+91).
 */
export async function runPatientImport(workspaceId: number, rows: Record<string, unknown>[], commit: boolean): Promise<ImportSummary> {
  const seenPhones = new Set<string>();
  const seenEmails = new Set<string>();
  const results: ImportLineResult[] = [];
  // Rows that fit the plan's active-patient limit. Checked in the preview too, so the clinic sees the cut-off first.
  const room = await patientRoom(workspaceId);
  let remaining = room.left;

  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    const line = typeof row.line === "number" ? row.line : index + 2;
    const name = text(row.fullName).trim();
    const fail = (message: string): ImportLineResult => ({ line, name, status: "error", message });

    const dob = parseImportDate(text(row.dateOfBirth));
    if ("error" in dob) {
      results.push(fail(dob.error));
      continue;
    }
    const sex = parseImportSex(text(row.sex));
    if (sex === null) {
      results.push(fail("Sex should be Male, Female, Other or left empty."));
      continue;
    }
    const bloodText = text(row.bloodGroup).trim();
    const bloodGroup = bloodText ? (BLOOD_GROUP_CHOICES.find((b) => b.toLowerCase() === bloodText.toLowerCase()) ?? bloodText) : "";

    const input: RegisterPatientInput = {
      fullName: name,
      dateOfBirth: dob.value,
      sex,
      phoneCountry: DEFAULT_COUNTRY,
      phone: text(row.phone),
      email: text(row.email).trim(),
      bloodGroup,
      emergencyName: text(row.emergencyName),
      emergencyRelation: text(row.emergencyRelation),
      emergencyPhoneCountry: DEFAULT_COUNTRY,
      emergencyPhone: text(row.emergencyPhone),
      allergies: text(row.allergies),
      conditions: text(row.conditions),
    };
    const problems = Object.values(validateRegisterPatient(input));
    if (problems.length > 0) {
      results.push(fail(problems.join(" ")));
      continue;
    }

    const phone = phoneToStore(input.phoneCountry, input.phone);
    const email = input.email ? input.email.toLowerCase() : null;

    if ((phone && seenPhones.has(phone)) || (email && seenEmails.has(email))) {
      results.push({ line, name, status: "duplicate", message: "Same phone or email as an earlier row in this file." });
      continue;
    }
    const existing = await findPatientByContact(workspaceId, phone, email);
    if (existing) {
      results.push({ line, name, status: "duplicate", message: `Already registered as ${existing.mrn} (${existing.fullName}).` });
      continue;
    }

    if (phone) seenPhones.add(phone);
    if (email) seenEmails.add(email);
    if (remaining !== null && remaining <= 0) {
      results.push(fail(room.message));
      continue;
    }
    if (!commit) {
      if (remaining !== null) remaining -= 1;
      results.push({ line, name, status: "ready", message: "Ready to import." });
      continue;
    }

    try {
      const created = await createPatient({
        workspaceId,
        fullName: input.fullName,
        dateOfBirth: dob.value ? new Date(`${dob.value}T00:00:00Z`) : null,
        sex: sex as "FEMALE" | "MALE" | "OTHER" | "UNKNOWN",
        phone,
        email,
        bloodGroup: bloodGroup || null,
        emergency: input.emergencyName.trim()
          ? {
              name: input.emergencyName.trim(),
              relation: input.emergencyRelation.trim(),
              phone: phoneToStore(input.emergencyPhoneCountry, input.emergencyPhone) ?? "",
            }
          : null,
        allergies: parseList(input.allergies),
        conditions: parseList(input.conditions),
      });
      if (remaining !== null) remaining -= 1;
      results.push({ line, name, status: "imported", message: `Saved as ${created.mrn}.` });
    } catch {
      results.push(fail("Could not save this row. Try again."));
    }
  }

  const count = (status: ImportLineResult["status"]) => results.filter((r) => r.status === status).length;
  return {
    results,
    ready: count("ready"),
    imported: count("imported"),
    duplicate: count("duplicate"),
    error: count("error"),
  };
}
