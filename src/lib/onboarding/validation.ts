/**
 * Onboarding rules, shared by the wizards (in the browser) and the save actions (on the server).
 * Plain functions only, so this file is safe to import from both sides.
 */

import { phoneError, isCountry } from "@/lib/phone";
import { isTimeZone } from "@/lib/timezones";
import { validateAddress } from "@/lib/address";
import { hoursError, type OpeningHours } from "@/lib/opening-hours";

export type Errors = Record<string, string>;

/** Specialities, grouped for the dropdown. A doctor picks the one that best describes their practice. */
export const SPECIALITY_GROUPS: { label: string; options: string[] }[] = [
  {
    label: "General and primary care",
    options: ["General practice", "Family medicine", "Internal medicine", "Emergency medicine", "Geriatrics", "Preventive and lifestyle medicine"],
  },
  {
    label: "Medical specialities",
    options: [
      "Allergy and immunology",
      "Cardiology",
      "Critical care medicine",
      "Dermatology and venereology",
      "Endocrinology and diabetes",
      "Gastroenterology and hepatology",
      "Haematology",
      "Infectious diseases",
      "Medical oncology",
      "Nephrology",
      "Neurology",
      "Nuclear medicine",
      "Pain medicine",
      "Palliative care",
      "Pulmonology and respiratory medicine",
      "Rheumatology",
      "Sleep medicine",
      "Sports medicine",
    ],
  },
  {
    label: "Women, children and mental health",
    options: [
      "Obstetrics and gynaecology",
      "Fertility and reproductive medicine",
      "Paediatrics",
      "Neonatology",
      "Adolescent medicine",
      "Psychiatry",
      "Clinical psychology",
      "Addiction medicine",
    ],
  },
  {
    label: "Surgical specialities",
    options: [
      "General surgery",
      "Bariatric surgery",
      "Cardiac surgery",
      "Cardiothoracic surgery",
      "Colorectal surgery",
      "Neurosurgery",
      "Oncology surgery",
      "Orthopaedics",
      "Paediatric surgery",
      "Plastic and reconstructive surgery",
      "Spine surgery",
      "Trauma surgery",
      "Urology",
      "Vascular surgery",
      "Anaesthesiology",
    ],
  },
  {
    label: "Diagnostics and imaging",
    options: ["Radiology", "Interventional radiology", "Pathology", "Laboratory medicine", "Radiation oncology"],
  },
  {
    label: "Eye, ear, nose and throat",
    options: ["Ophthalmology", "ENT (ear, nose and throat)", "Audiology"],
  },
  {
    label: "Rehabilitation and therapy",
    options: ["Physical medicine and rehabilitation", "Occupational medicine", "Nutrition and dietetics"],
  },
  {
    label: "Dental",
    options: [
      "Dentistry (general)",
      "Oral and maxillofacial surgery",
      "Orthodontics",
      "Periodontics",
      "Endodontics",
      "Prosthodontics",
      "Paediatric dentistry",
      "Oral medicine and radiology",
    ],
  },
  {
    label: "Other systems of medicine",
    options: ["Ayurveda", "Homeopathy", "Unani", "Siddha", "Naturopathy", "Yoga and integrative medicine"],
  },
  { label: "Other", options: ["Other (not listed)"] },
];

export const SPECIALITIES: string[] = SPECIALITY_GROUPS.flatMap((g) => g.options);

/** Names used before the list was expanded, mapped to their current names so saved records still show. */
const RENAMED_SPECIALITIES: Record<string, string> = {
  Dermatology: "Dermatology and venereology",
  ENT: "ENT (ear, nose and throat)",
  Dentistry: "Dentistry (general)",
};

export function currentSpeciality(saved: string | null | undefined): string {
  if (!saved) return "";
  return RENAMED_SPECIALITIES[saved] ?? saved;
}

export const DEPARTMENTS = ["Front desk", "Billing", "Nursing", "Laboratory", "Pharmacy", "Administration", "Other"];

/** Choosing these opens a text box so the person can say what they mean. */
export const OTHER_SPECIALITY = "Other (not listed)";
export const OTHER_DEPARTMENT = "Other";

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Not sure"];

export const SEX_OPTIONS = [
  { value: "FEMALE", label: "Female" },
  { value: "MALE", label: "Male" },
  { value: "OTHER", label: "Other" },
  { value: "UNKNOWN", label: "Prefer not to say" },
] as const;

export const FACILITY_TYPES = [
  { value: "INDEPENDENT_CLINIC", label: "Independent clinic" },
  { value: "POLYCLINIC", label: "Polyclinic" },
  { value: "HOSPITAL", label: "Hospital" },
] as const;



function requiredText(value: string, label: string, max: number): string | undefined {
  const v = value.trim();
  if (!v) return `Enter ${label}.`;
  if (v.length > max) return `Use ${max} characters or fewer.`;
  return undefined;
}

// ───────────────────────────── Clinic ─────────────────────────────

export type ClinicStepId = "clinic" | "outlet" | "doctor" | "staff";

export type ClinicOnboardingInput = {
  clinicName: string;
  facilityType: string;
  clinicPhoneCountry: string;
  clinicPhone: string;
  clinicAddress: string;
  timeZone: string;
  outletName: string;
  outletCountry: string;
  outletLine1: string;
  outletLine2: string;
  outletCity: string;
  outletRegion: string;
  outletPostalCode: string;
  /** Strings from the inputs. Empty when the pin was not set on the map. */
  outletLatitude: string;
  outletLongitude: string;
  openingHours: OpeningHours;
  speciality: string;
  specialityOther: string;
  qualifications: string;
  registrationNumber: string;
  registeringBody: string;
  yearsExperience: string;
  department: string;
  departmentOther: string;
};

/** Doctors and the owner (who is also the lead doctor) answer the professional questions. */
export function clinicStepsFor(role: string): ClinicStepId[] {
  return role === "OWNER" || role === "DOCTOR" ? ["clinic", "outlet", "doctor"] : ["clinic", "outlet", "staff"];
}

export function validateClinicStep(step: ClinicStepId, input: ClinicOnboardingInput): Errors {
  const errors: Errors = {};

  if (step === "clinic") {
    const name = requiredText(input.clinicName, "your clinic or hospital name", 120);
    if (name) errors.clinicName = name;
    if (!input.facilityType) errors.facilityType = "Choose the type of facility.";
    const phone = phoneError(input.clinicPhoneCountry, input.clinicPhone);
    if (phone) errors.clinicPhone = phone;
    const address = requiredText(input.clinicAddress, "the clinic address", 300);
    if (address) errors.clinicAddress = address;
    if (!isTimeZone(input.timeZone)) errors.timeZone = "Choose a time zone from the list.";
  }

  if (step === "outlet") {
    const name = requiredText(input.outletName, "the name patients will see for this location", 120);
    if (name) errors.outletName = name;
    if (!isCountry(input.outletCountry)) errors.outletCountry = "Choose the country this location is in.";
    else {
      // Country-specific checks (state, PIN code, ZIP, postcode). Keys get the "outlet" prefix to match the form.
      const address = validateAddress(input.outletCountry, {
        line1: input.outletLine1,
        line2: input.outletLine2,
        city: input.outletCity,
        region: input.outletRegion,
        postalCode: input.outletPostalCode,
      });
      for (const [key, message] of Object.entries(address)) {
        if (message) errors[`outlet${key.charAt(0).toUpperCase()}${key.slice(1)}`] = message;
      }
    }
    const hasLat = input.outletLatitude.trim() !== "";
    const hasLng = input.outletLongitude.trim() !== "";
    if (hasLat !== hasLng) errors.outletLatitude = "Set the pin on the map again, or leave both empty.";
    else if (hasLat) {
      const lat = Number(input.outletLatitude);
      const lng = Number(input.outletLongitude);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        errors.outletLatitude = "The map pin is out of range. Set it again.";
      }
    }
    const hours = hoursError(input.openingHours);
    if (hours) errors.openingHours = hours;
  }

  if (step === "doctor") {
    if (!SPECIALITIES.includes(input.speciality)) errors.speciality = "Choose your speciality.";
    else if (input.speciality === OTHER_SPECIALITY) {
      const other = requiredText(input.specialityOther, "a short description of your speciality", 80);
      if (other) errors.specialityOther = other;
    }
    const quals = requiredText(input.qualifications, "your qualifications, for example MBBS, MD", 200);
    if (quals) errors.qualifications = quals;
    const reg = input.registrationNumber.trim();
    if (!reg) errors.registrationNumber = "Enter your medical registration number.";
    else if (reg.length < 3 || reg.length > 40 || !/^[A-Za-z0-9/.\- ]+$/.test(reg)) {
      errors.registrationNumber = "Use 3 to 40 letters, numbers, dashes or slashes.";
    }
    const body = requiredText(input.registeringBody, "the council or body that registered you", 120);
    if (body) errors.registeringBody = body;
    const years = input.yearsExperience.trim();
    if (!/^\d{1,2}$/.test(years) || Number(years) > 70) errors.yearsExperience = "Enter your years of practice (0 to 70).";
  }

  if (step === "staff") {
    if (!DEPARTMENTS.includes(input.department)) errors.department = "Choose your department.";
    else if (input.department === OTHER_DEPARTMENT) {
      const other = requiredText(input.departmentOther, "your department", 60);
      if (other) errors.departmentOther = other;
    }
  }

  return errors;
}

// ───────────────────────────── Patient ─────────────────────────────

export type PatientStepId = "personal" | "contact" | "health" | "consent";

export const PATIENT_STEPS: PatientStepId[] = ["personal", "contact", "health", "consent"];

export type PatientIntakeInput = {
  dateOfBirth: string;
  sex: string;
  phoneCountry: string;
  phone: string;
  bloodGroup: string;
  city: string;
  address: string;
  emergencyName: string;
  emergencyRelation: string;
  emergencyPhoneCountry: string;
  emergencyPhone: string;
  allergies: string;
  conditions: string;
  medications: string;
  consentCare: boolean;
  consentRecords: boolean;
  consentMarketing: boolean;
};

/** Splits a comma or new-line separated answer into a clean list. */
export function toList(raw: string): string[] {
  return raw
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
}

export function validatePatientStep(step: PatientStepId, input: PatientIntakeInput): Errors {
  const errors: Errors = {};

  if (step === "personal") {
    const dob = input.dateOfBirth;
    if (!dob) errors.dateOfBirth = "Enter your date of birth.";
    else {
      const date = new Date(`${dob}T00:00:00Z`);
      const now = new Date();
      if (Number.isNaN(date.getTime())) errors.dateOfBirth = "Enter a valid date.";
      else if (date > now) errors.dateOfBirth = "The date of birth can't be in the future.";
      else if (now.getUTCFullYear() - date.getUTCFullYear() > 120) errors.dateOfBirth = "Check the year of birth.";
    }
    if (!SEX_OPTIONS.some((o) => o.value === input.sex)) errors.sex = "Choose an option.";
    const phone = phoneError(input.phoneCountry, input.phone);
    if (phone) errors.phone = phone;
    if (input.bloodGroup && !BLOOD_GROUPS.includes(input.bloodGroup)) errors.bloodGroup = "Choose a blood group from the list.";
  }

  if (step === "contact") {
    const city = requiredText(input.city, "your city", 80);
    if (city) errors.city = city;
    const address = requiredText(input.address, "your address", 300);
    if (address) errors.address = address;
    const name = requiredText(input.emergencyName, "an emergency contact's name", 80);
    if (name) errors.emergencyName = name;
    const relation = requiredText(input.emergencyRelation, "how they are related to you", 40);
    if (relation) errors.emergencyRelation = relation;
    const phone = phoneError(input.emergencyPhoneCountry, input.emergencyPhone);
    if (phone) errors.emergencyPhone = phone;
  }

  if (step === "health") {
    if (input.allergies.length > 1000) errors.allergies = "Keep this list shorter.";
    if (input.conditions.length > 1000) errors.conditions = "Keep this list shorter.";
    if (input.medications.length > 1000) errors.medications = "Use 1000 characters or fewer.";
  }

  if (step === "consent") {
    if (!input.consentCare) errors.consentCare = "Agree to continue. We can't set up your record without this.";
  }

  return errors;
}

export function validatePatientIntake(input: PatientIntakeInput): Errors {
  return Object.assign({}, ...PATIENT_STEPS.map((s) => validatePatientStep(s, input)));
}

/**
 * Splits a saved value into the dropdown choice and the "Other" text. A value that is not in the
 * list was typed in as "Other", so it goes back into the text box.
 */
export function splitChoice(saved: string | null | undefined, options: string[], other: string): { choice: string; otherText: string } {
  if (!saved) return { choice: "", otherText: "" };
  if (options.includes(saved) && saved !== other) return { choice: saved, otherText: "" };
  return { choice: other, otherText: saved };
}
