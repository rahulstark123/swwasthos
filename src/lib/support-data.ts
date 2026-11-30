// Support tickets for the clinic. Sample data for UI development; with the backend these live in the
// database (see prisma/schema.prisma) and replies are sent by email as well.

export type TicketStatus = "open" | "in-progress" | "waiting-for-you" | "resolved";
export type TicketPriority = "low" | "normal" | "urgent";
export type TicketCategory = "Billing" | "Bookings" | "Clinical records" | "Queue and outlets" | "Account and access" | "Something else";

export type TicketMessage = { id: string; from: "you" | "support"; name: string; text: string; at: string };

export type Ticket = {
  id: string;
  subject: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
  messages: TicketMessage[];
};

export const ticketCategories: TicketCategory[] = ["Billing", "Bookings", "Clinical records", "Queue and outlets", "Account and access", "Something else"];

export const ticketStatusMeta: Record<TicketStatus, { label: string; tone: "info" | "warning" | "success" | "neutral" }> = {
  open: { label: "Open", tone: "info" },
  "in-progress": { label: "In progress", tone: "warning" },
  "waiting-for-you": { label: "Waiting for you", tone: "warning" },
  resolved: { label: "Resolved", tone: "success" },
};

export const tickets: Ticket[] = [
  {
    id: "TK-1042",
    subject: "Booking page shows wrong time for video visits",
    category: "Bookings",
    priority: "normal",
    status: "in-progress",
    createdAt: "2026-11-27 10:12",
    updatedAt: "2026-11-28 16:40",
    messages: [
      { id: "m1", from: "you", name: "Dr. Anil Sharma", text: "Patients booking video visits see 30 minutes later than the clinic time.", at: "2026-11-27 10:12" },
      { id: "m2", from: "support", name: "Swwasth Support", text: "Thanks for the report. We reproduced it with a clinic in a different time zone and are fixing it now.", at: "2026-11-28 16:40" },
    ],
  },
  {
    id: "TK-1037",
    subject: "Invoice INV-1039 still shows as unpaid",
    category: "Billing",
    priority: "urgent",
    status: "waiting-for-you",
    createdAt: "2026-11-25 09:05",
    updatedAt: "2026-11-26 11:20",
    messages: [
      { id: "m3", from: "you", name: "Dr. Anil Sharma", text: "The patient paid in cash on 29 Nov but the invoice still shows due.", at: "2026-11-25 09:05" },
      { id: "m4", from: "support", name: "Swwasth Support", text: "Could you confirm the receipt number you gave the patient, so we can check the payment record?", at: "2026-11-26 11:20" },
    ],
  },
  {
    id: "TK-1029",
    subject: "How do I add a second outlet?",
    category: "Queue and outlets",
    priority: "low",
    status: "resolved",
    createdAt: "2026-11-10 14:30",
    updatedAt: "2026-11-11 09:15",
    messages: [
      { id: "m5", from: "you", name: "Dr. Anil Sharma", text: "We opened a City Centre branch. How do I set it up?", at: "2026-11-10 14:30" },
      { id: "m6", from: "support", name: "Swwasth Support", text: "Go to Settings, then Outlets, and choose Add outlet. Then set each doctor's hours in Appointments, Availability.", at: "2026-11-11 09:15" },
    ],
  },
];

export const helpTopics = [
  { title: "Set up online booking", desc: "Share your booking link and set doctor hours." },
  { title: "Record a payment", desc: "Mark invoices as paid and print receipts." },
  { title: "Add a doctor or staff member", desc: "Invite people and choose what they can access." },
  { title: "Use the live queue", desc: "Check in patients and move them through the room." },
];
