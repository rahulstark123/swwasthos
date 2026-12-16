/** Navigation shared by the public header, mobile menu and footer. */

export const NAV_LINKS = [
  { href: "/#features", label: "Features" },
  { href: "/#specialties", label: "Specialties" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
  { href: "/about", label: "About" },
];

export const DEMO_HREF = "/#contact";
export const DEMO_LABEL = "Book a demo";

/** Two separate sign-in experiences: the clinic workspace and the patient portal. */
export const LOGIN_LINKS = [
  { href: "/login", label: "Staff", desc: "Doctors, receptionists and admins", tone: "bg-cobalt-700 text-white" },
  { href: "/login?as=patient", label: "Patient", desc: "Appointments, prescriptions and bills", tone: "bg-sand-400 text-cobalt-950" },
];

export const ENQUIRY_EMAIL = "hello@swwasthos.online";
export const SUPPORT_EMAIL = "support@swwasthos.online";
