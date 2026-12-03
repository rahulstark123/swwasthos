import { randomInt } from "node:crypto";

/** A new patient code: 8 digits, from 10000000 to 99999999, so it never starts with 0 and always has 8 digits. */
export function newPatientCode(): string {
  return String(randomInt(10000000, 100000000));
}

/** Whatever the patient typed, reduced to its digits. Spaces and dashes are allowed. */
export function digitsOnly(code: string): string {
  return code.replace(/\D/g, "");
}
