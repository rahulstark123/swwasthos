import "server-only";
import { db } from "@/lib/db";
import { displayPhone } from "@/lib/phone";
import { ROLE_LABELS } from "@/lib/workspace-types";
import { navFor } from "@/lib/permissions";
import { formatClinicDate } from "@/lib/date-format";

/**
 * Global search: patients, invoices, staff and pages for the signed-in person's clinic. Each group only
 * includes what that person's role may open, the same rule the menu uses.
 */

export type SearchGroup = "Patients" | "Invoices" | "Staff" | "Pages";
export type SearchResult = { id: string; group: SearchGroup; title: string; detail: string; href: string; icon: string };

const PAGES: { label: string; href: string; icon: string }[] = [
  { label: "Dashboard", href: "/dashboard", icon: "dashboard" },
  { label: "Queue", href: "/queue", icon: "confirmation_number" },
  { label: "Appointments", href: "/appointments", icon: "calendar_month" },
  { label: "Patients", href: "/patients", icon: "group" },
  { label: "Billing", href: "/billing", icon: "receipt_long" },
  { label: "Reports", href: "/reports", icon: "bar_chart" },
  { label: "Staff", href: "/staff", icon: "badge" },
  { label: "Settings", href: "/settings/profile", icon: "settings" },
  { label: "Plan and billing", href: "/settings/plan", icon: "credit_card" },
  { label: "Outlets", href: "/settings/outlets", icon: "storefront" },
];

const PER_GROUP = 5;
const MAX_QUERY = 80;
const contains = (q: string) => ({ contains: q, mode: "insensitive" as const });
const money = (amount: unknown, currency: string) =>
  Number(amount).toLocaleString("en-IN", { style: "currency", currency, maximumFractionDigits: 0 });

export async function searchClinic(workspaceId: number, permissions: readonly string[], rawQuery: string): Promise<SearchResult[]> {
  const q = rawQuery.trim().replace(/\s+/g, " ").slice(0, MAX_QUERY);
  if (!q) return [];

  const nav = navFor(permissions);
  const allowed = (href: string) => nav.some((n) => href === n || href.startsWith(`${n}/`));
  // Phone numbers are stored as +countrycode digits, so a run of digits in the query is matched inside them.
  const digits = q.replace(/\D/g, "");

  const [patients, invoices, members, clinic] = await Promise.all([
    allowed("/patients")
      ? db.patient.findMany({
          where: {
            workspaceId,
            OR: [
              { fullName: contains(q) },
              { mrn: contains(q) },
              { email: contains(q) },
              ...(digits.length >= 3 ? [{ phone: { contains: digits } }] : []),
            ],
          },
          orderBy: { fullName: "asc" },
          take: PER_GROUP,
          select: { id: true, fullName: true, mrn: true, email: true, phone: true },
        })
      : [],
    allowed("/billing")
      ? db.invoice.findMany({
          where: { workspaceId, OR: [{ number: contains(q) }, { patient: { fullName: contains(q) } }] },
          orderBy: { issuedAt: "desc" },
          take: PER_GROUP,
          select: { id: true, number: true, total: true, currency: true, issuedAt: true, patient: { select: { fullName: true } } },
        })
      : [],
    permissions.includes("team")
      ? db.membership.findMany({
          where: { workspaceId, status: "ACTIVE", profile: { fullName: contains(q) } },
          orderBy: { profile: { fullName: "asc" } },
          take: PER_GROUP,
          select: { id: true, role: true, department: true, profile: { select: { fullName: true } } },
        })
      : [],
    db.workspace.findUnique({ where: { id: workspaceId }, select: { dateFormat: true } }),
  ]);
  const dateFormat = clinic?.dateFormat ?? "DD/MM/YYYY";

  const needle = q.toLowerCase();
  const pages = PAGES.filter((p) => allowed(p.href) && p.label.toLowerCase().includes(needle));

  return [
    ...patients.map((p) => ({
      id: `patient-${p.id}`,
      group: "Patients" as const,
      title: p.fullName,
      detail: [p.mrn, displayPhone(p.phone), p.email].filter(Boolean).join(" · ") || "No contact details",
      href: `/patients/${p.id}`,
      icon: "person",
    })),
    ...invoices.map((inv) => ({
      id: `invoice-${inv.id}`,
      group: "Invoices" as const,
      title: inv.number,
      detail: `${inv.patient.fullName} · ${money(inv.total, inv.currency)} · ${formatClinicDate(inv.issuedAt, dateFormat)}`,
      href: "/billing",
      icon: "receipt_long",
    })),
    ...members.map((m) => ({
      id: `staff-${m.id}`,
      group: "Staff" as const,
      title: m.profile.fullName,
      detail: [ROLE_LABELS[m.role] ?? m.role, m.department].filter(Boolean).join(" · "),
      href: "/staff",
      icon: "badge",
    })),
    ...pages.map((p) => ({
      id: `page-${p.href}`,
      group: "Pages" as const,
      title: p.label,
      detail: "Go to page",
      href: p.href,
      icon: p.icon,
    })),
  ];
}
