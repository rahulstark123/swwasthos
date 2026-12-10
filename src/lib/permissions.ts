/**
 * What a team member may do in the clinic. Shared by the server (every check) and the browser (the staff
 * screen and the menu), so both agree.
 *
 * Four basic roles come with a starting set of permissions:
 * - Clinic owner and administrator hold every permission, and it cannot be reduced.
 * - Doctor and receptionist start with a preset, which an owner or administrator can change for each person.
 * A custom role is a named list of permissions that an owner or administrator builds and gives to people.
 */

import { COMMUNITY_LAUNCHED } from "@/lib/feature-flags";

export const PERMISSIONS = [
  { key: "queue", label: "Queue", blurb: "See today's queue, check people in and move them along." },
  { key: "appointments", label: "Appointments", blurb: "The calendar, bookings and doctor availability." },
  { key: "patients", label: "Patients", blurb: "Patient records, consultations, documents and lab results." },
  { key: "billing", label: "Billing", blurb: "Invoices, payments and unpaid bills." },
  { key: "reports", label: "Reports", blurb: "Clinic reports and the performance figures." },
  { key: "community", label: "Community", blurb: "Post updates for patients who have booked, and see how many are in the community." },
  { key: "team", label: "Team", blurb: "Add people, change their roles and permissions, and manage custom roles." },
  { key: "clinic", label: "Clinic setup", blurb: "Locations, payment setup, the booking page and booking types." },
] as const;

export type Permission = (typeof PERMISSIONS)[number]["key"];

export const ALL_PERMISSIONS: Permission[] = PERMISSIONS.map((p) => p.key);

const PERMISSION_SET = new Set<string>(ALL_PERMISSIONS);

export function isPermission(value: unknown): value is Permission {
  return typeof value === "string" && PERMISSION_SET.has(value);
}

/** The roles whose permissions are fixed: they always hold everything. */
export const LOCKED_ROLES = ["OWNER", "ADMIN"] as const;

export const BASIC_ROLE_PRESETS: Record<"DOCTOR" | "RECEPTIONIST", Permission[]> = {
  DOCTOR: ["queue", "appointments", "patients", "reports", "community"],
  RECEPTIONIST: ["queue", "appointments", "patients", "billing"],
};

/** The basic roles an owner or administrator can change. Owners and administrators are always fixed. */
export const EDITABLE_BASIC_ROLES = ["DOCTOR", "RECEPTIONIST"] as const;
export type EditableBasicRole = (typeof EDITABLE_BASIC_ROLES)[number];

/** What each editable basic role currently starts with, as this clinic has set it. */
export type BasicRolePresets = Record<EditableBasicRole, Permission[]>;

/**
 * Reads the clinic's saved basic-role permissions. Anything missing or not recognised falls back to the built-in
 * preset, so a clinic that has never changed a role sees the defaults.
 */
export function presetsFrom(saved: unknown): BasicRolePresets {
  const presets: BasicRolePresets = {
    DOCTOR: [...BASIC_ROLE_PRESETS.DOCTOR],
    RECEPTIONIST: [...BASIC_ROLE_PRESETS.RECEPTIONIST],
  };
  if (saved && typeof saved === "object") {
    const record = saved as Record<string, unknown>;
    for (const role of EDITABLE_BASIC_ROLES) {
      const list = normalisePermissions(record[role]);
      if (list) presets[role] = list;
    }
  }
  return presets;
}

/** The permissions a basic role starts with. Owners and administrators get every permission. */
export function presetFor(role: string, presets: BasicRolePresets = BASIC_ROLE_PRESETS): Permission[] {
  if (role === "OWNER" || role === "ADMIN") return [...ALL_PERMISSIONS];
  if (role === "DOCTOR" || role === "RECEPTIONIST") return [...presets[role]];
  return [];
}

/**
 * The permissions a person really has. Owners and administrators always have all of them, whatever is stored.
 */
export function effectivePermissions(role: string, stored: readonly string[]): Permission[] {
  if ((LOCKED_ROLES as readonly string[]).includes(role)) return [...ALL_PERMISSIONS];
  return ALL_PERMISSIONS.filter((p) => stored.includes(p));
}

/** Checks a permission list from a request: only known permissions, no duplicates, in catalog order. Null if invalid. */
export function normalisePermissions(list: unknown): Permission[] | null {
  if (!Array.isArray(list)) return null;
  if (!list.every(isPermission)) return null;
  return ALL_PERMISSIONS.filter((p) => list.includes(p));
}

/** The menu items (hrefs) a set of permissions opens. Dashboard and settings are open to everyone. */
export function navFor(permissions: readonly string[]): string[] {
  const menu = ["/dashboard"];
  if (permissions.includes("queue")) menu.push("/queue");
  if (permissions.includes("appointments")) menu.push("/appointments");
  if (permissions.includes("patients")) menu.push("/patients");
  if (permissions.includes("billing")) menu.push("/billing");
  if (permissions.includes("reports")) menu.push("/reports");
  if (COMMUNITY_LAUNCHED && permissions.includes("community")) menu.push("/community");
  if (permissions.includes("team")) menu.push("/staff");
  menu.push("/settings");
  return menu;
}
