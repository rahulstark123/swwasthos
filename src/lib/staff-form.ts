import { emailError, newPasswordError } from "@/lib/auth/validation";
import { phoneError } from "@/lib/phone";
import { INVITABLE_ROLES, type StaffRole } from "@/lib/staff-types";

/**
 * The rules for adding a team member with a login. Shared by the form (browser) and the API (server),
 * so both agree. The password follows the same rules as sign-up.
 */

export type NewStaffInput = {
  fullName: string;
  email: string;
  phoneCountry: string;
  phone: string;
  password: string;
  role: string;
  speciality: string;
  department: string;
  /** A custom role to give. Null to use the chosen permissions, or the role's preset when none are sent. */
  customRoleId: string | null;
  /** The permissions chosen for this person. The server checks them against the catalog. */
  permissions: string[];
};

export function validateNewStaff(input: NewStaffInput): Record<string, string> {
  const errors: Record<string, string> = {};

  const name = input.fullName.trim();
  if (name.length < 2) errors.fullName = "Enter their full name.";
  else if (name.length > 80) errors.fullName = "Use 80 characters or fewer.";

  const email = emailError(input.email);
  if (email) errors.email = email;

  const phone = phoneError(input.phoneCountry, input.phone);
  if (phone) errors.phone = phone;

  const password = newPasswordError(input.password);
  if (password) errors.password = password;

  if (!INVITABLE_ROLES.includes(input.role as StaffRole)) errors.role = "Choose a role.";

  if (input.role === "DOCTOR") {
    const speciality = input.speciality.trim();
    if (!speciality) errors.speciality = "Enter the doctor's speciality.";
    else if (speciality.length > 80) errors.speciality = "Use 80 characters or fewer.";
  }

  if (input.department.trim().length > 60) errors.department = "Use 60 characters or fewer.";
  return errors;
}

/**
 * The details that can be changed for a team member after they are added. The email and password are not
 * here: the email is their sign-in, and the password is theirs to change.
 */
export type StaffDetailsInput = {
  fullName: string;
  phoneCountry: string;
  phone: string;
  role: string;
  speciality: string;
  department: string;
  /** The custom role this person has, or null when their permissions are set one by one. */
  customRoleId: string | null;
  /** The permissions this person has. Ignored for the owner and administrators, who keep all of them. */
  permissions: string[];
};

/** `roleLocked` is true for the clinic owner, whose role cannot be changed here. */
export function validateStaffDetails(input: StaffDetailsInput, roleLocked: boolean): Record<string, string> {
  const errors: Record<string, string> = {};

  const name = input.fullName.trim();
  if (name.length < 2) errors.fullName = "Enter their full name.";
  else if (name.length > 80) errors.fullName = "Use 80 characters or fewer.";

  const phone = phoneError(input.phoneCountry, input.phone);
  if (phone) errors.phone = phone;

  if (!roleLocked && !INVITABLE_ROLES.includes(input.role as StaffRole)) errors.role = "Choose a role.";

  if (!roleLocked && input.role === "DOCTOR") {
    const speciality = input.speciality.trim();
    if (!speciality) errors.speciality = "Enter the doctor's speciality.";
    else if (speciality.length > 80) errors.speciality = "Use 80 characters or fewer.";
  }

  if (input.department.trim().length > 60) errors.department = "Use 60 characters or fewer.";
  return errors;
}

/** A strong random password that meets every sign-up rule, for the "Suggest a password" button. */
export function suggestPassword(): string {
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789", "!#$%&*+?@"];
  const all = sets.join("");
  const pick = (chars: string) => {
    const n = new Uint32Array(1);
    crypto.getRandomValues(n);
    return chars[n[0] % chars.length];
  };
  const chars = [...sets.map(pick), ...Array.from({ length: 10 }, () => pick(all))];
  // Shuffle so the guaranteed characters are not always at the start.
  for (let i = chars.length - 1; i > 0; i--) {
    const n = new Uint32Array(1);
    crypto.getRandomValues(n);
    const j = n[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}
