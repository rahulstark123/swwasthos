/**
 * Swwasth OS plans: one place for names, prices, limits and what each plan includes.
 * Used by the landing page, the plan settings screen, the comparison table and the billing checks.
 *
 * Four plans: Free, Basic, Growth and Max Pro. Every new clinic gets the 7-day free trial first, with every
 * limit unlocked. When the trial ends and no paid period is running, the clinic moves to the Free plan and
 * keeps its data on the Free limits. Paid plans are bought in Settings, Plan and billing.
 *
 * Plans are limited by active patients, not by doctors. A clinic can add as many doctors as it needs on
 * every plan. The limits that change what a clinic can do are patients, locations, staff logins (receptionists,
 * admins and owners; doctors are not counted), messages a month and the features listed in MODULE_ROWS.
 *
 * "Active patient": a patient who was registered or had an appointment in the last 12 months.
 * Old records that nobody has visited do not count, so a clinic moving in its history is not penalised.
 */

export type PaidPlanKey = "basic" | "growth" | "max_pro";
export type PlanKey = "free" | PaidPlanKey;

export type Plan = {
  key: PlanKey;
  name: string;
  tagline: string;
  /** Rupees per month when billed monthly. 0 for the Free plan. */
  monthly: number;
  /** Rupees per month when billed yearly (about 20% less). 0 for the Free plan. */
  annual: number;
  /** Maximum active patients. */
  patientLimit: number;
  /** Maximum active locations (branches or outlets). null = unlimited. */
  locationLimit: number | null;
  /** Maximum active staff logins, not counting doctors. null = unlimited. */
  staffLimit: number | null;
  /** AI assistant credits a month. A simple question costs 1 credit; a full analysis costs more. */
  aiCredits: number;
  featured: boolean;
  /** What the landing card lists. Keep each line short. */
  highlights: string[];
};

export const PLANS: Plan[] = [
  {
    key: "free",
    name: "Free",
    tagline: "For a solo doctor getting started",
    monthly: 0,
    annual: 0,
    patientLimit: 200,
    locationLimit: 1,
    staffLimit: 1,
    aiCredits: 10,
    featured: false,
    highlights: [
      "Up to 200 active patients",
      "Unlimited doctors",
      "1 location",
      "1 staff login (the owner)",
      "Patient records, appointments, live queue and prescriptions",
      "Billing and invoices",
      "Online booking page",
      "20 reminders a month, sent by hand",
      "10 AI assistant credits a month",
      "Export your data any time",
    ],
  },
  {
    key: "basic",
    name: "Basic",
    tagline: "For solo practitioners and small clinics",
    monthly: 499,
    annual: 399,
    patientLimit: 2000,
    locationLimit: 1,
    staffLimit: 2,
    aiCredits: 50,
    featured: false,
    highlights: [
      "Up to 2,000 active patients",
      "Unlimited doctors",
      "1 location",
      "2 staff logins (receptionists and admins)",
      "Patients, appointments, live queue and prescriptions",
      "Billing and invoices",
      "Online booking page",
      "100 reminders a month",
    ],
  },
  {
    key: "growth",
    name: "Growth",
    tagline: "For growing clinics and multi-doctor practices",
    monthly: 999,
    annual: 799,
    patientLimit: 10000,
    locationLimit: 2,
    staffLimit: null,
    aiCredits: 100,
    featured: true,
    highlights: [
      "Everything in Basic",
      "Up to 10,000 active patients",
      "Unlimited staff logins with roles",
      "Up to 2 locations",
      "Patient portal",
      "Reports and follow-up management",
      "1,000 reminders a month, sent automatically",
    ],
  },
  {
    key: "max_pro",
    name: "Max Pro",
    tagline: "For polyclinics, hospitals and multi-site groups",
    monthly: 1999,
    annual: 1599,
    patientLimit: 50000,
    locationLimit: null,
    staffLimit: null,
    aiCredits: 250,
    featured: false,
    highlights: [
      "Everything in Growth",
      "Up to 50,000 active patients",
      "Unlimited locations",
      "Advanced analytics",
      "WhatsApp reminders and automated workflows",
      "Custom roles and an audit log",
      "Priority support and onboarding help",
    ],
  },
];

export function planByKey(key: PlanKey): Plan {
  const plan = PLANS.find((p) => p.key === key);
  if (!plan) throw new Error(`Unknown plan: ${key}`);
  return plan;
}

/** "10,000" for display. Plain grouping keeps server and browser output identical. */
export function formatCount(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** "₹1,999" for display. */
export function formatPrice(rupees: number): string {
  return `₹${formatCount(rupees)}`;
}

/** A cell in the comparison: a tick, a dash, or a short note such as "2 logins". */
export type PlanCell = boolean | string;

export type ModuleRow = {
  group: string;
  label: string;
  values: Record<PlanKey, PlanCell>;
};

const ALL = { free: true, basic: true, growth: true, max_pro: true } as const;

/**
 * Which module is in which plan. The order is the order shown on the page.
 * The Free plan keeps the core clinic work (patients, appointments, queue, prescriptions, billing, the
 * booking page and exporting data), so a solo doctor can run the day on it. The reasons for the split: features
 * that cost us money per use (messages, storage, WhatsApp) and features built for larger teams (locations, custom
 * roles, analytics, automation) are reserved for the plans that need them. Patient safety and data access are
 * never behind a paywall (see the last group).
 */
export const MODULE_ROWS: ModuleRow[] = [
  { group: "Clinic essentials", label: "Patient records, registration and duplicate checks", values: { ...ALL } },
  { group: "Clinic essentials", label: "Appointments, doctor schedules and live queue", values: { ...ALL } },
  { group: "Clinic essentials", label: "Digital prescriptions and reusable templates", values: { ...ALL } },
  { group: "Clinic essentials", label: "Billing, invoices and payment records", values: { ...ALL } },
  { group: "Clinic essentials", label: "Doctors", values: { free: "Unlimited", basic: "Unlimited", growth: "Unlimited", max_pro: "Unlimited" } },
  { group: "Clinic essentials", label: "Patient documents (encrypted storage)", values: { free: "500 MB", basic: "2 GB", growth: "10 GB", max_pro: "50 GB" } },

  { group: "Online presence", label: "Public online booking page", values: { ...ALL } },
  { group: "Online presence", label: "Patient portal: records, bookings and documents", values: { free: false, basic: false, growth: true, max_pro: true } },

  { group: "Team", label: "Default roles: owner, administrator, doctor, receptionist", values: { ...ALL } },
  { group: "Team", label: "Custom roles and permissions", values: { free: false, basic: false, growth: false, max_pro: true } },

  { group: "Messages and automation", label: "Appointment reminders (SMS and email)", values: { free: "20 a month, sent by hand", basic: "100 a month, sent by hand", growth: "1,000 a month, automatic", max_pro: "5,000 a month, automatic" } },
  { group: "Messages and automation", label: "WhatsApp reminders and recall campaigns", values: { free: false, basic: false, growth: false, max_pro: true } },
  { group: "Messages and automation", label: "Automated workflows: auto-invoice, no-show follow-up", values: { free: false, basic: false, growth: false, max_pro: true } },

  { group: "Reports", label: "Daily dashboard and visit summary", values: { ...ALL } },
  { group: "Reports", label: "Standard reports: revenue, visits and per-doctor activity", values: { free: false, basic: false, growth: true, max_pro: true } },
  { group: "Reports", label: "Advanced analytics: retention, cohorts and benchmarks", values: { free: false, basic: false, growth: false, max_pro: true } },
  { group: "Reports", label: "AI assistant credits a month (simple question = 1 credit)", values: { free: "10", basic: "50", growth: "100", max_pro: "250" } },

  { group: "Compliance and data", label: "Export all your data at any time", values: { ...ALL } },
  { group: "Compliance and data", label: "Audit log of staff actions", values: { free: false, basic: false, growth: false, max_pro: true } },

  { group: "Support", label: "Support channel", values: { free: "Help guides and email, 5 business days", basic: "Email, 2 business days", growth: "Email and chat, 1 business day", max_pro: "Priority phone and WhatsApp, same day" } },
  { group: "Support", label: "Onboarding and data import", values: { free: "Self-serve guides", basic: "Self-serve guides", growth: "Guided setup call", max_pro: "Dedicated onboarding and data migration" } },
];

/** Plans shown as the comparison columns, in order. */
export const PLAN_ORDER: PlanKey[] = ["free", "basic", "growth", "max_pro"];

/** Plans a clinic can buy. The Free plan is what a clinic moves to when the trial ends, so it is never bought. */
export const PAID_PLAN_ORDER: PaidPlanKey[] = ["basic", "growth", "max_pro"];
