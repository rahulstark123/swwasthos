/** Patient list as the app receives it from /api/patients. Shared by the server and the browser. */

export type PatientRow = {
  id: string;
  mrn: string;
  portalCode: string | null; // permanent 8-digit code the patient enters once to link their login
  name: string;
  sex: string; // "Female", "Male", "Other", or "" when not recorded
  age: number | null;
  email: string | null;
  phone: string | null;
  bloodGroup: string | null;
  allergies: { substance: string; severity: string }[];
  problems: { name: string; status: string }[]; // active and controlled problems only
};

export type PatientPage = {
  items: PatientRow[];
  total: number;
  page: number;
  pageSize: number;
};

export const PATIENT_PAGE_SIZES = [10, 20, 50];
export const DEFAULT_PATIENT_PAGE_SIZE = 10;
