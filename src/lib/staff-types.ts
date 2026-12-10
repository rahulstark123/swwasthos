/** Staff data as the app receives it from /api/staff. Shared by the server and the browser. */

export type StaffRole = "OWNER" | "DOCTOR" | "RECEPTIONIST" | "ADMIN";
export type StaffStatus = "ACTIVE" | "INVITED" | "INACTIVE";

export type StaffMemberRow = {
  id: string; // membership id
  name: string;
  email: string;
  role: StaffRole;
  roleLabel: string;
  department: string | null;
  speciality: string | null;
  status: StaffStatus;
  branches: string[];
  phone: string | null; // E.164, for the edit form
  joinedAt: string; // ISO date
  isYou: boolean;
  canChange: boolean; // whether this person's status can be changed by the viewer
  permissions: string[]; // what this person may do (catalog keys)
  customRoleId: string | null;
  customRoleName: string | null;
  /** Owners and administrators hold every permission, so their access cannot be edited. */
  accessLocked: boolean;
  /** Whether the viewer may change this person's role, custom role and permissions. */
  canEditAccess: boolean;
};

export type InvitationRow = {
  id: string;
  name: string | null;
  email: string;
  role: StaffRole;
  roleLabel: string;
  department: string | null;
  expiresAt: string;
};

export type CustomRoleRow = {
  id: string;
  name: string;
  description: string | null;
  permissions: string[];
  memberCount: number;
};

export type StaffResponse = {
  members: StaffMemberRow[];
  invitations: InvitationRow[];
  customRoles: CustomRoleRow[];
  /** What the doctor and receptionist roles start with in this clinic. */
  basicRoles: Record<"DOCTOR" | "RECEPTIONIST", string[]>;
  canManage: boolean; // the viewer has the Team permission
};

/** Roles that can be given to someone new. Owners are created at sign-up, so they are not offered. */
export const INVITABLE_ROLES: StaffRole[] = ["DOCTOR", "RECEPTIONIST", "ADMIN"];
