/**
 * Support tickets: the types, rules and help topics shared by the support screen and the server.
 * Tickets themselves are saved in the database (support_tickets and support_messages).
 */

export const TICKET_CATEGORIES = ["Billing", "Bookings", "Clinical records", "Queue and outlets", "Account and access", "Something else"] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const TICKET_PRIORITIES = ["LOW", "NORMAL", "URGENT"] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export type TicketStatus = "OPEN" | "IN_PROGRESS" | "WAITING_FOR_YOU" | "RESOLVED";

export const ticketStatusMeta: Record<TicketStatus, { label: string; tone: "info" | "warning" | "success" }> = {
  OPEN: { label: "Open", tone: "info" },
  IN_PROGRESS: { label: "In progress", tone: "warning" },
  WAITING_FOR_YOU: { label: "Waiting for you", tone: "warning" },
  RESOLVED: { label: "Resolved", tone: "success" },
};

/** A ticket as the list shows it. Dates are ISO strings. */
export type TicketSummary = {
  id: string;
  number: string;
  subject: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  contactName: string;
  createdAt: string;
  updatedAt: string;
};

export type TicketMessage = {
  id: string;
  fromSupport: boolean;
  authorName: string;
  body: string;
  createdAt: string;
};

export type TicketDetail = TicketSummary & { contactPhone: string | null; messages: TicketMessage[] };

export const SUBJECT_MIN = 5;
export const SUBJECT_MAX = 120;
export const DESCRIPTION_MIN = 10;
export const DESCRIPTION_MAX = 4000;
export const REPLY_MAX = 4000;

export type TicketInput = {
  subject: string;
  category: string;
  priority: string;
  description: string;
  contactName: string;
  contactPhone: string;
};

/** Checks a new ticket. Returns one message per field that needs fixing; empty when it is fine. */
export function validateTicket(input: TicketInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const subject = input.subject.trim();
  if (subject.length < SUBJECT_MIN) errors.subject = `Add a short subject, at least ${SUBJECT_MIN} characters.`;
  else if (subject.length > SUBJECT_MAX) errors.subject = `Keep the subject under ${SUBJECT_MAX} characters.`;
  if (!(TICKET_CATEGORIES as readonly string[]).includes(input.category)) errors.category = "Choose a category.";
  if (!(TICKET_PRIORITIES as readonly string[]).includes(input.priority)) errors.priority = "Choose how urgent it is.";
  const description = input.description.trim();
  if (description.length < DESCRIPTION_MIN) errors.description = `Describe the problem in at least ${DESCRIPTION_MIN} characters.`;
  else if (description.length > DESCRIPTION_MAX) errors.description = `Keep the description under ${DESCRIPTION_MAX} characters.`;
  if (!input.contactName.trim()) errors.contactName = "Tell us who we should reply to.";
  else if (input.contactName.trim().length > 80) errors.contactName = "Keep the name under 80 characters.";
  const phone = input.contactPhone.trim();
  if (phone && !/^[+0-9 ()-]{7,20}$/.test(phone)) errors.contactPhone = "Enter a phone number with digits only, or leave it empty.";
  return errors;
}

export const helpTopics = [
  { title: "Set up online booking", desc: "Share your booking link and set doctor hours." },
  { title: "Record a payment", desc: "Mark invoices as paid and print receipts." },
  { title: "Add a doctor or staff member", desc: "Invite people and choose what they can access." },
  { title: "Use the live queue", desc: "Check in patients and move them through the room." },
];

/** Swwasth OS support contact, shown on the support screen. */
export const SUPPORT_PHONE_DISPLAY = "+91 91100 62950";
export const SUPPORT_PHONE_LINK = "+919110062950";
export const SUPPORT_EMAIL = "support@swwasthos.online";
