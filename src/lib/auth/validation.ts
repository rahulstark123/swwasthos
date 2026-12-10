/**
 * Email and password rules shared by the sign-in and sign-up forms (in the browser) and by the
 * server actions. Keeping one copy means the browser can never accept something the server rejects.
 * Plain functions only, so this file is safe to import from both sides.
 */

export type AuthField = "firstName" | "lastName" | "email" | "phone" | "organisation" | "role" | "password" | "terms";
export type FieldErrors = Partial<Record<AuthField, string>>;

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;
const EMAIL_MAX = 254;
const LOCAL_PART_MAX = 64;

export const passwordRules = [
  { id: "length", label: "At least 12 characters", test: (p: string) => p.length >= PASSWORD_MIN },
  { id: "upper", label: "An uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { id: "lower", label: "A lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { id: "digit", label: "A number", test: (p: string) => /[0-9]/.test(p) },
  { id: "symbol", label: "A symbol (for example ! or #)", test: (p: string) => /[^A-Za-z0-9]/.test(p) },
];

// Practical email pattern (RFC-style local part, dotted domain with a 2+ letter top-level domain).
const EMAIL_PATTERN =
  /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;

function joinList(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** Returns an error message, or undefined when the email is valid. */
export function emailError(raw: string): string | undefined {
  const value = raw.trim();
  if (!value) return "Enter your email address.";
  if (/\s/.test(value)) return "An email address can't contain spaces.";
  if (value.length > EMAIL_MAX) return "This email address is too long.";
  if (!EMAIL_PATTERN.test(value)) return "Enter a valid email address, like name@clinic.com.";
  if (value.split("@")[0].length > LOCAL_PART_MAX) return "The part before the @ is too long.";
  return undefined;
}

/** Sign-in only checks that a password was entered. Existing accounts may predate the current rules. */
export function signInPasswordError(password: string): string | undefined {
  if (!password) return "Enter your password.";
  if (password.length > PASSWORD_MAX) return `Use ${PASSWORD_MAX} characters or fewer.`;
  return undefined;
}

/** New passwords must meet every rule shown on the sign-up form. */
export function newPasswordError(password: string): string | undefined {
  if (!password) return "Create a password.";
  if (password.length > PASSWORD_MAX) return `Use ${PASSWORD_MAX} characters or fewer.`;
  const unmet = passwordRules.filter((r) => !r.test(password)).map((r) => r.label.toLowerCase());
  if (unmet.length) return `Your password needs ${joinList(unmet)}.`;
  return undefined;
}

/** Patients can sign in with an email or a phone number. Clinic staff always use email. */
export function validateSignIn(input: { email: string; password: string; method?: "email" | "phone"; phoneProblem?: string }): FieldErrors {
  const errors: FieldErrors = {};
  if (input.method === "phone") {
    if (input.phoneProblem) errors.phone = input.phoneProblem;
  } else {
    const email = emailError(input.email);
    if (email) errors.email = email;
  }
  const password = signInPasswordError(input.password);
  if (password) errors.password = password;
  return errors;
}

export type SignUpInput = {
  audience?: "clinic" | "patient";
  firstName: string;
  lastName: string;
  email: string;
  organisation: string;
  role: string;
  password: string;
  terms: boolean;
  /** Patients may sign up with a phone number instead of an email. */
  method?: "email" | "phone";
  phoneProblem?: string;
};

export function validateSignUp(input: SignUpInput): FieldErrors {
  const errors: FieldErrors = {};
  const isPatient = input.audience === "patient";
  if (!input.firstName.trim()) errors.firstName = "Enter your first name.";
  else if (input.firstName.trim().length > 60) errors.firstName = "Use 60 characters or fewer.";
  if (!input.lastName.trim()) errors.lastName = "Enter your last name.";
  else if (input.lastName.trim().length > 60) errors.lastName = "Use 60 characters or fewer.";
  if (input.method === "phone") {
    if (input.phoneProblem) errors.phone = input.phoneProblem;
  } else {
    const email = emailError(input.email);
    if (email) errors.email = email;
  }
  if (!isPatient) {
    if (!input.organisation.trim()) errors.organisation = "Enter your clinic or hospital name.";
    else if (input.organisation.trim().length > 120) errors.organisation = "Use 120 characters or fewer.";
    if (!input.role) errors.role = "Choose your role.";
  }
  const password = newPasswordError(input.password);
  if (password) errors.password = password;
  if (!input.terms) errors.terms = "Accept the Terms of Service and Privacy Policy to continue.";
  return errors;
}

export const SIGN_UP_FIELDS: AuthField[] = ["firstName", "lastName", "email", "phone", "organisation", "role", "password", "terms"];
