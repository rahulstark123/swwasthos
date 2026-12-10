/**
 * What the clinic app receives after sign-in: the signed-in person, their clinic (workspace), the
 * branches they can work at, and the menu items their role allows. Shared by the server and the browser.
 */

export type WorkspaceBranch = {
  id: string;
  name: string;
  branch: string;
  address: string;
  hoursLabel: string | null;
  openDays: number[]; // 0 = Sunday … 6 = Saturday
  countryCode: string | null;
};

export type WorkspaceResponse = {
  profile: {
    id: string;
    name: string;
    email: string;
    initials: string;
    role: string; // role key, e.g. OWNER
    roleLabel: string; // e.g. "Clinic owner"
    permissions: string[]; // what this person may do (catalog keys, see src/lib/permissions.ts)
    department: string | null;
  };
  workspace: {
    id: number; // the workspace number
    name: string;
    facilityType: string | null;
    timeZone: string;
    currency: string;
    dateFormat: string; // DD/MM/YYYY, MM/DD/YYYY or YYYY-MM-DD
    bookingSlug: string | null; // null until the clinic creates its booking page
  };
  branches: WorkspaceBranch[];
  /** What the clinic can use now: the free trial, its paid plan, or the Free plan. Shown in the sidebar. */
  access: {
    state: "trial" | "paid" | "free";
    label: string; // "Free trial", "Max Pro", "Free plan"
    daysLeft: number | null;
    endsOn: string | null; // YYYY-MM-DD
  };
  /** Hrefs of the menu items this person can open, in menu order. */
  nav: string[];
};

/** Every page in the clinic menu, in order. */
export const NAV_HREFS = ["/dashboard", "/queue", "/appointments", "/patients", "/community", "/billing", "/reports", "/staff", "/settings"];

/** The phone's bottom bar shows the first few items the person can open. */
export const MOBILE_NAV_HREFS = ["/dashboard", "/queue", "/appointments", "/patients", "/billing"];

export const ROLE_LABELS: Record<string, string> = {
  OWNER: "Clinic owner",
  DOCTOR: "Doctor",
  RECEPTIONIST: "Receptionist",
  ADMIN: "Clinic administrator",
};

