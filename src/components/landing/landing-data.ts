// Landing page content. Also used for the page's structured data and /llms.txt, so all three always agree.

import { BellRing, CalendarClock, ChartColumn, FolderHeart, Hospital, Pill, ReceiptIndianRupee, Smile, Sparkles, Stethoscope } from "lucide-react";
import { PLANS, formatPrice } from "@/lib/plans";

export const specialties = [
  {
    id: "gp",
    icon: Stethoscope,
    label: "General Physicians",
    title: "30-Second Consultations for High-Volume OPD",
    desc: "Handle 30–60 daily patients smoothly with reusable fever, BP, and diabetes Rx templates, quick vitals entry, and instant dosage instructions.",
    tags: ["1-Click Rx Templates", "Vitals History Graph", "Walk-in Token Queue"],
    card: {
      heading: "Sample GP Template: Viral Fever",
      lines: [
        "1. Tab. Paracetamol 650mg — SOS (Fever > 100°F)",
        "2. Cap. Pantoprazole 40mg — 1-0-0 (Before breakfast)",
      ],
      footnote: "Follow-up: Review in 3 days if fever persists.",
    },
  },
  {
    id: "dental",
    icon: Smile,
    label: "Dental Care",
    title: "Multi-Sitting Treatment Plans & Part-Payments",
    desc: "Track RCT sittings, scaling, and crown procedures with clear sitting-by-sitting billing and automated patient reminders for the next chair visit.",
    tags: ["Sitting Tracker", "Outstanding Balance Ledger", "Post-Procedure Care Notes"],
    card: {
      heading: "Treatment Plan: Root Canal (Tooth #46)",
      lines: [
        "Sitting 1 (Done): Access & BMP • ₹1,500 Paid",
        "Sitting 2 (04 Dec): Obturation • ₹2,000 Due",
      ],
      footnote: null,
    },
  },
  {
    id: "derm",
    icon: Sparkles,
    label: "Dermatology",
    title: "Skincare Regimens & Procedure Follow-ups",
    desc: "Prescribe morning/night topical routines clearly so patients never confuse order of application, and schedule 4-week skin review nudges automatically.",
    tags: ["AM / PM Routine Format", "Session Packages", "4-Week Review Reminders"],
    card: {
      heading: "Regimen: Acne Maintenance",
      lines: [
        "AM: Gentle Cleanser + SPF 50 Sunscreen",
        "PM: Adapalene 0.1% Gel (Pea-sized, alternate nights)",
      ],
      footnote: null,
    },
  },
  {
    id: "poly",
    icon: Hospital,
    label: "Polyclinics & Hospitals",
    title: "Multi-Doctor Queues & Doctor-Wise Revenue",
    desc: "Run multiple consultation rooms from one reception desk. Route walk-in tokens to the right doctor and view doctor-wise daily collections at closing time.",
    tags: ["Multi-Doctor Rooms", "Role-Based Staff Access", "Doctor-Wise Revenue"],
    card: {
      heading: "Today's Doctor Split",
      lines: [
        "Dr. Sharma (General): 16 patients • ₹11,200",
        "Dr. Deshmukh (Derm): 12 patients • ₹7,300",
      ],
      footnote: null,
    },
  },
] as const;

/** What changes when a clinic moves from paper and spreadsheets. */
export const changes = [
  { before: "Paper patient records", after: "Digital patient records", text: "Visits, prescriptions, reports and allergies stay in one patient file." },
  { before: "Manual appointment registers", after: "Organised appointments and a token queue", text: "Reception and doctors work from the same live list." },
  { before: "Disconnected billing", after: "Billing and payments in the same place", text: "Invoices, payments and dues sit next to the visit they belong to." },
  { before: "Forgotten follow-ups", after: "Patient reminders", text: "Each follow-up has a date, and the patient gets a reminder for it." },
  { before: "No clear view of the business", after: "Reports you can read", text: "See visits, collections and dues by doctor and by location." },
];

/** `name` is the short form shown in very large type. */
export const features = [
  { icon: FolderHeart, name: "Patients", title: "Patient Management", desc: "Every patient record, visit history and medical detail in one organised place." },
  { icon: CalendarClock, name: "Appointments", title: "Smart Appointments", desc: "Schedule appointments, manage waiting queues and track daily visits." },
  { icon: Pill, name: "Prescriptions", title: "Digital Prescriptions", desc: "Create professional digital prescriptions using reusable templates." },
  { icon: ReceiptIndianRupee, name: "Billing", title: "Billing & Payments", desc: "Generate invoices, track collections and manage outstanding payments." },
  { icon: BellRing, name: "Follow-ups", title: "Patient Follow-ups", desc: "Keep patients informed with appointment reminders and follow-up workflows." },
  { icon: ChartColumn, name: "Reports", title: "Analytics", desc: "Understand appointments, revenue, patient retention and performance." },
];

/** Plan cards for the pricing section. Names, prices and limits come from src/lib/plans.ts. */
export const plans = PLANS.map((p) => ({
  key: p.key,
  name: p.name,
  tagline: p.tagline,
  monthly: formatPrice(p.monthly),
  annual: formatPrice(p.annual),
  featured: p.featured,
  // The Free plan starts with sign-up. The paid plans ask for a demo first.
  cta: p.key === "free" ? "Start for free" : `Book a demo for ${p.name}`,
  href: p.key === "free" ? "/signup" : null,
  features: p.highlights,
}));

export const faqs = [
  {
    q: "What is Health by Rasim Labs?",
    a: "Health by Rasim Labs is an all-in-one Healthcare Operating System for hospitals, polyclinics, clinics and every other healthcare provider. Our plans are built for solo practitioners, growing clinics and multi-site hospitals.",
  },
  {
    q: "Who can use the platform?",
    a: "General physicians, dental care, dermatologists, polyclinics and hospitals in cities of every size.",
  },
  {
    q: "Can I add more than one doctor?",
    a: "Yes. Every plan includes unlimited doctors, each with their own schedule and queue. Plans are priced by active patients: people registered or seen in the last 12 months. Groups above 50,000 active patients can talk to us about a custom plan.",
  },
  {
    q: "Is there a free plan?",
    a: "Every new clinic gets a 7-day free trial with every feature unlocked. After that, the Free plan keeps the essentials running: up to 200 active patients, one location and one staff login. Upgrade any time for more.",
  },
  {
    q: "Can I create digital prescriptions?",
    a: "Yes, create clean printable prescriptions with reusable templates and clear dosage instructions.",
  },
  {
    q: "Is my data secure?",
    a: "Records are protected with role-based staff permissions and organisation-level data separation. Compliance with applicable data protection laws is part of our plan.",
  },
  {
    q: "Can I migrate from existing software?",
    a: "Yes, we help import your existing patient lists from spreadsheets, CSV files, or older software during onboarding.",
  },
  {
    q: "Can I cancel my subscription?",
    a: "Monthly plans can be cancelled with full export access to your data.",
  },
];
