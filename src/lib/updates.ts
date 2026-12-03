/**
 * What's new and announcements shown under Help & more. Add new entries at the top of each list.
 * Dates are YYYY-MM-DD.
 */

export type WhatsNewKind = "new" | "improved" | "fixed";

export type WhatsNewEntry = { id: string; date: string; kind: WhatsNewKind; title: string; body: string };
export type Announcement = { id: string; date: string; title: string; body: string };

export const WHATS_NEW_KIND_LABEL: Record<WhatsNewKind, { label: string; tone: "info" | "neutral" | "success" }> = {
  new: { label: "New", tone: "info" },
  improved: { label: "Improved", tone: "neutral" },
  fixed: { label: "Fixed", tone: "success" },
};

export const WHATS_NEW: WhatsNewEntry[] = [
  {
    id: "support-tickets",
    date: "2026-12-03",
    kind: "new",
    title: "Support tickets",
    body: "Raise a ticket from Help & more, follow the replies, and mark it resolved once it is sorted.",
  },
  {
    id: "patient-invoices",
    date: "2026-12-03",
    kind: "new",
    title: "Invoices for patients",
    body: "Create an invoice from Billing with a patient from your list. It shows on that patient's record under Bills.",
  },
  {
    id: "free-plan",
    date: "2026-12-03",
    kind: "new",
    title: "Free plan",
    body: "After your trial you can stay on the Free plan, with up to 200 active patients and one location. Paid plans add more.",
  },
  {
    id: "integrations-payments",
    date: "2026-12-03",
    kind: "improved",
    title: "Integrations & Payments",
    body: "The Integrations settings are now called Integrations & Payments. Set up payments and video services there.",
  },
  {
    id: "booking-types",
    date: "2026-12-01",
    kind: "new",
    title: "Booking types, video links and Google sign-in",
    body: "Offer different kinds of booking, connect video services to them, and sign in with Google.",
  },
  {
    id: "booking-fixes",
    date: "2026-12-01",
    kind: "fixed",
    title: "Booking, patient lookup and clinic icon",
    body: "Fixed problems with booking and patient lookup, and the clinic icon in the browser tab.",
  },
];

export const ANNOUNCEMENTS: Announcement[] = [
  {
    id: "support-open",
    date: "2026-12-03",
    title: "Support is open",
    body: "Call +91 91100 62950 or raise a ticket from Help & more. For any problem that stops patient care, please call.",
  },
  {
    id: "free-plan-live",
    date: "2026-12-03",
    title: "Free plan is available",
    body: "After your trial you can keep using Swwasth OS on the Free plan. Compare the plans under Settings, Plan and billing.",
  },
];
