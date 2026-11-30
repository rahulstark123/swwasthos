import { phoneError, toE164 } from "@/lib/phone";

/**
 * Register-patient form rules. Shared by the form (browser) and the API (server), so both agree.
 * Plain functions only.
 */

export type RegisterPatientInput = {
  fullName: string;
  dateOfBirth: string; // YYYY-MM-DD or ""
  sex: string; // MALE, FEMALE, OTHER, UNKNOWN
  phoneCountry: string;
  phone: string;
  email: string;
  bloodGroup: string;
  emergencyName: string;
  emergencyRelation: string;
  emergencyPhoneCountry: string;
  emergencyPhone: string;
  allergies: string; // comma or new-line separated
  conditions: string; // comma or new-line separated
};

export type PatientFormErrors = Record<string, string>;

export const SEX_CHOICES = [
  { value: "FEMALE", label: "Female" },
  { value: "MALE", label: "Male" },
  { value: "OTHER", label: "Other" },
  { value: "UNKNOWN", label: "Prefer not to say" },
] as const;

export const BLOOD_GROUP_CHOICES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Not sure"];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Splits "penicillin, peanuts" into a clean list (at most 20 items, each up to 80 characters). */
export function parseList(text: string): string[] {
  return text
    .split(/[,\n]/)
    .map((s) => s.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 20);
}

/** The date of birth is valid, not in the future, and not more than 120 years ago. */
function dobError(dob: string): string | undefined {
  if (!dob) return undefined;
  const date = new Date(`${dob}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "Enter a valid date of birth.";
  const now = new Date();
  if (date > now) return "The date of birth can't be in the future.";
  if (now.getUTCFullYear() - date.getUTCFullYear() > 120) return "Check the year of birth.";
  return undefined;
}

export function validateRegisterPatient(input: RegisterPatientInput): PatientFormErrors {
  const errors: PatientFormErrors = {};

  const name = input.fullName.trim();
  if (!name) errors.fullName = "Enter the patient's full name.";
  else if (name.length > 80) errors.fullName = "Use 80 characters or fewer.";

  const dob = dobError(input.dateOfBirth);
  if (dob) errors.dateOfBirth = dob;

  if (!SEX_CHOICES.some((s) => s.value === input.sex)) errors.sex = "Choose an option.";

  const phone = phoneError(input.phoneCountry, input.phone);
  if (phone) errors.phone = phone;

  const email = input.email.trim();
  if (email && (!EMAIL.test(email) || email.length > 254)) errors.email = "Enter a valid email, like name@example.com.";

  if (input.bloodGroup && !BLOOD_GROUP_CHOICES.includes(input.bloodGroup)) errors.bloodGroup = "Choose a blood group from the list.";

  // An emergency contact is all or nothing: a partial one is not useful to the clinic.
  const anyEmergency = [input.emergencyName, input.emergencyRelation, input.emergencyPhone].some((v) => v.trim());
  if (anyEmergency) {
    if (!input.emergencyName.trim()) errors.emergencyName = "Enter the emergency contact's name.";
    if (!input.emergencyRelation.trim()) errors.emergencyRelation = "Enter how they are related to the patient.";
    const ePhone = phoneError(input.emergencyPhoneCountry, input.emergencyPhone);
    if (ePhone) errors.emergencyPhone = ePhone;
  }

  return errors;
}

/** The phone in E.164 form, or null. Used for storage and duplicate checks. */
export function phoneToStore(country: string, national: string): string | null {
  return national.trim() ? toE164(country, national) : null;
}
