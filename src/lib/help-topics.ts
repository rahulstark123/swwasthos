/**
 * Help topics for the whole app. Each topic has short steps in plain words.
 * Button names here must match what is on screen. Update the steps when a screen changes.
 */

export const HELP_AREAS = [
  "Patients",
  "Consultations",
  "Appointments and queue",
  "Billing",
  "Settings and team",
  "For patients",
  "Support",
] as const;

export type HelpArea = (typeof HELP_AREAS)[number];

export type HelpTopic = {
  id: string;
  area: HelpArea;
  title: string;
  summary: string;
  steps: string[];
};

export const HELP_TOPICS: HelpTopic[] = [
  {
    id: "add-patient",
    area: "Patients",
    title: "Add a new patient",
    summary: "Register someone so you can book them, bill them and keep their record.",
    steps: [
      "Click Add new patient at the top right.",
      "Enter the full name, date of birth and mobile number.",
      "Add an emergency contact, allergies or long-term conditions if you know them.",
      "If the screen says the person may already be registered, check the existing record first.",
      "Click Register patient.",
    ],
  },
  {
    id: "find-patient",
    area: "Patients",
    title: "Find a patient and open their record",
    summary: "Search by name or phone number to reach anyone already registered.",
    steps: [
      "Use the search at the top of the screen, or open Patients.",
      "Type the name, phone number or patient ID.",
      "Click the patient to open their record.",
    ],
  },
  {
    id: "record-consultation",
    area: "Consultations",
    title: "Record a consultation",
    summary: "Write up a visit: vitals, what the patient says, your findings, the diagnosis, the plan and the medicines.",
    steps: [
      "Open the patient's record.",
      "Click New consultation.",
      "Fill in Vitals, Chief complaint and history, Examination, Diagnosis and Plan.",
      "Add any medicines under Prescription.",
      "Open Review and sign and check that every item is ticked.",
      "Click Sign consultation, or Sign and finish if you added medicines. The visit then appears at the top of the patient's timeline.",
    ],
  },
  {
    id: "save-draft",
    area: "Consultations",
    title: "Save a consultation and continue later",
    summary: "Stop halfway and pick it up again without losing what you wrote.",
    steps: [
      "Close the consultation window before you sign. Your entries are kept as a draft.",
      "Open the same patient's record. The button now says Resume consultation.",
      "Click it to carry on where you stopped.",
    ],
  },
  {
    id: "book-appointment",
    area: "Appointments and queue",
    title: "Book an appointment",
    summary: "Put a visit in the calendar for a patient and a doctor.",
    steps: [
      "Open Appointments.",
      "Click Book an appointment.",
      "Choose the patient, the doctor, the date and the time.",
      "Save the appointment. It shows on the calendar.",
    ],
  },
  {
    id: "add-to-queue",
    area: "Appointments and queue",
    title: "Add a patient to today's queue",
    summary: "Give a patient a place in line when they arrive at the clinic.",
    steps: [
      "Open Queue.",
      "Click Add patient, or Get a token.",
      "Pick the patient and click Add to queue.",
      "For someone with a booked visit, use Check in on the day or Check in on the appointments screen.",
    ],
  },
  {
    id: "booking-link",
    area: "Appointments and queue",
    title: "Share your online booking page",
    summary: "Let patients book with you from their phone, without calling the clinic.",
    steps: [
      "Open Appointments.",
      "If you do not have a booking page yet, click Create booking page.",
      "Click Copy link.",
      "Send the link on WhatsApp, put it on your website or print it for the reception desk.",
    ],
  },
  {
    id: "booking-types",
    area: "Appointments and queue",
    title: "Set what patients can book",
    summary: "Create the kinds of visit patients can choose, and how they pay for them.",
    steps: [
      "Open Appointments and go to Booking types.",
      "Click New booking type.",
      "Enter the name and how long the visit takes.",
      "Under How patients pay, choose Pay at the clinic or Pay online when booking.",
      "Click Create booking type.",
    ],
  },
  {
    id: "create-invoice",
    area: "Billing",
    title: "Create an invoice",
    summary: "Bill a patient for a visit or a service, and note any payment already received.",
    steps: [
      "Open Billing and click New invoice.",
      "Choose the location and the patient from the list.",
      "Add each item with its quantity and price, and add tax if it applies.",
      "If the patient has already paid, fill in Payment received now with the method.",
      "Click Create invoice. It shows on the patient's record under Bills.",
    ],
  },
  {
    id: "payments-setup",
    area: "Settings and team",
    title: "Set up how you get paid",
    summary: "Add the UPI ID or the Razorpay account that receives patient payments.",
    steps: [
      "Open Settings and go to Integrations & Payments.",
      "To take payments by UPI, enter the UPI ID that should receive them and save.",
      "To take card and online payments, enter your Razorpay Key ID and Key Secret from your Razorpay dashboard, then save.",
    ],
  },
  {
    id: "add-location",
    area: "Settings and team",
    title: "Add another location",
    summary: "Run more than one outlet from the same account.",
    steps: [
      "Open Settings and go to Outlets.",
      "Click Add location.",
      "Enter the name and address of the location, and its opening hours.",
      "Save. The new location appears in the location switcher at the top of the sidebar.",
    ],
  },
  {
    id: "switch-location",
    area: "Settings and team",
    title: "Switch between locations",
    summary: "See the queue, appointments and billing for one outlet at a time.",
    steps: [
      "Open the location switcher at the top of the sidebar.",
      "Pick the location you want to work on.",
    ],
  },
  {
    id: "add-team-member",
    area: "Settings and team",
    title: "Add a team member",
    summary: "Give a receptionist, nurse or doctor their own login with the right access.",
    steps: [
      "Open Team and roles from Settings.",
      "Click Add team member.",
      "Enter their name, email and role.",
      "Send the invite. They show as Invite pending until they sign in.",
    ],
  },
  {
    id: "change-plan",
    area: "Settings and team",
    title: "Change your plan",
    summary: "Move to a plan with more patients or locations, or stay on the Free plan.",
    steps: [
      "Open Settings and go to Plan and billing.",
      "Compare the plans and pick the one you want.",
      "Follow the steps on the screen to confirm.",
    ],
  },
  {
    id: "raise-ticket",
    area: "Support",
    title: "Raise a support ticket",
    summary: "Ask our team for help. You can follow their replies on the same screen.",
    steps: [
      "Open Help & more at the top right and choose Contact support.",
      "Click Add ticket.",
      "Add a subject, choose a category and say how urgent it is.",
      "Describe the problem and click Send ticket.",
      "For a problem that stops patient care, also call +91 91100 62950.",
    ],
  },
  {
    id: "patient-prescriptions",
    area: "For patients",
    title: "See the medicines your doctor gave you",
    summary: "Look back at every prescription, with the date and the doctor.",
    steps: [
      "Open Prescriptions from the menu.",
      "Pick a prescription to see the medicines, how to take them and the date.",
    ],
  },
  {
    id: "patient-bills",
    area: "For patients",
    title: "Check your bills",
    summary: "See what you have paid and what is still due.",
    steps: ["Open Bills from the menu.", "Each bill shows the date, the amount and whether it is paid."],
  },
  {
    id: "patient-tools",
    area: "For patients",
    title: "Track your water, medicines and walks",
    summary: "Simple daily check-ins that you can use every day.",
    steps: [
      "Open My tools from the menu.",
      "Add a glass of water, tick off your medicines, or add the minutes you walked.",
      "Everything you enter stays on this device only.",
    ],
  },
];
