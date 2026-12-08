/**
 * Types and labels for What's new and Announcements under Help & more.
 * What's new entries are stored in the database (product_updates). Announcements are still listed here.
 * Dates are YYYY-MM-DD.
 */

export type ProductUpdateKind = "NEW" | "IMPROVED" | "FIXED";

/** One What's new entry, as the API returns it. */
export type ProductUpdate = { id: string; kind: ProductUpdateKind; title: string; body: string; publishedOn: string };

export const PRODUCT_UPDATE_KIND_LABEL: Record<ProductUpdateKind, { label: string; tone: "info" | "neutral" | "success" }> = {
  NEW: { label: "New", tone: "info" },
  IMPROVED: { label: "Improved", tone: "neutral" },
  FIXED: { label: "Fixed", tone: "success" },
};

export type Announcement = { id: string; date: string; title: string; body: string };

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
