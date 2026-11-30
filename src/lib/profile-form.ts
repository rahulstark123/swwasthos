import { phoneError, toE164 } from "@/lib/phone";

/** Profile rules shared by the settings form and the API. Plain functions only. */

export const DATE_FORMATS = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"] as const;

/** The largest signature image accepted, as a data URL (about 260 KB of PNG or JPEG). */
export const MAX_SIGNATURE_CHARS = 350_000;
export const SIGNATURE_PATTERN = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;

export type ProfileInput = {
  fullName: string;
  phoneCountry: string;
  phone: string;
  dateFormat: string;
  speciality: string;
  qualifications: string;
  registrationNumber: string;
  registeringBody: string;
  yearsExperience: string;
};

export type ProfileErrors = Record<string, string>;

export function validateProfile(input: ProfileInput, isDoctor: boolean): ProfileErrors {
  const errors: ProfileErrors = {};

  const name = input.fullName.trim();
  if (name.length < 2) errors.fullName = "Enter your full name.";
  else if (name.length > 80) errors.fullName = "Use 80 characters or fewer.";

  const phone = phoneError(input.phoneCountry, input.phone);
  if (phone) errors.phone = phone;

  if (!(DATE_FORMATS as readonly string[]).includes(input.dateFormat)) errors.dateFormat = "Choose a date format.";

  if (isDoctor) {
    if (!input.speciality.trim()) errors.speciality = "Enter your speciality.";
    else if (input.speciality.trim().length > 80) errors.speciality = "Use 80 characters or fewer.";
    if (!input.qualifications.trim()) errors.qualifications = "Enter your qualifications.";
    else if (input.qualifications.trim().length > 200) errors.qualifications = "Use 200 characters or fewer.";
    const reg = input.registrationNumber.trim();
    if (reg.length < 3 || reg.length > 40 || !/^[A-Za-z0-9/.\- ]+$/.test(reg)) {
      errors.registrationNumber = "Use 3 to 40 letters, numbers, dashes or slashes.";
    }
    if (!input.registeringBody.trim()) errors.registeringBody = "Enter the council or body that registered you.";
    else if (input.registeringBody.trim().length > 120) errors.registeringBody = "Use 120 characters or fewer.";
    if (!/^\d{1,2}$/.test(input.yearsExperience.trim()) || Number(input.yearsExperience.trim()) > 70) {
      errors.yearsExperience = "Enter your years in practice (0 to 70).";
    }
  }

  return errors;
}

export function phoneToStoreProfile(country: string, national: string): string | null {
  return toE164(country, national);
}

export function validSignature(dataUrl: string): string | null {
  if (dataUrl.length > MAX_SIGNATURE_CHARS) return "That image is too large. Use one under 250 KB.";
  if (!SIGNATURE_PATTERN.test(dataUrl)) return "The signature must be a PNG or JPEG image.";
  return null;
}
