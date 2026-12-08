// Mock data for UI development only. Replace with Prisma/Supabase queries when the backend is connected.
// All people, contacts and clinical values below are fictional.

export type Doctor = { id: string; name: string; speciality: string; room: string };

export type Allergy = { substance: string; reaction: string; severity: "mild" | "moderate" | "severe" };
export type Problem = { name: string; icd: string; since: string; status: "active" | "controlled" | "resolved" };
export type Medication = { name: string; strength: string; frequency: string; since: string; prescribedBy: string };
export type VitalsReading = {
  date: string;
  time: string;
  systolic: number;
  diastolic: number;
  pulse: number;
  tempF: number;
  spo2: number;
  weightKg: number;
  heightCm: number;
};
export type LabSeries = { test: string; unit: string; low: number; high: number; results: { date: string; value: number }[] };
export type PatientDocument = { name: string; kind: "Lab report" | "Imaging" | "Referral letter" | "Prescription" | "Other"; date: string; size: string };
export type AuditEntry = { when: string; who: string; action: string };
export type Visit = { date: string; doctorId: string; doctorName?: string; complaint: string; diagnosis: string; icd: string; notes: string; prescribed: string[] };

export type Patient = {
  id: string;
  mrn: string;
  portalCode?: string; // permanent 8-digit code the patient enters once to link their login; empty when not set
  name: string;
  dob: string; // "" when not recorded
  age: number | null; // null when the date of birth is not recorded
  sex: "M" | "F" | "O" | ""; // "" when not recorded
  email: string;
  phone: string;
  bloodGroup: string;
  emergencyContact: { name: string; relation: string; phone: string };
  allergies: Allergy[];
  problems: Problem[];
  medications: Medication[];
  vitals: VitalsReading[]; // oldest first
  labs: LabSeries[];
  documents: PatientDocument[];
  audit: AuditEntry[];
  lastVisit: string;
  nextFollowUp: string | null;
  visits: Visit[]; // newest first
};

export type QueueStatus = "waiting" | "in-room" | "done";

export type QueueEntry = {
  id: string;
  outletId: string;
  token: string;
  patientId: string;
  doctorId: string;
  reason: string;
  arrivedAt: string;
  status: QueueStatus;
};

export type Invoice = {
  id: string;
  outletId: string;
  patientId: string;
  date: string;
  items: { label: string; amount: number }[];
  status: "paid" | "partial" | "due";
  paid: number;
  method: string | null;
};

export const clinic = {
  name: "Sanjeevani Clinic",
  shift: "Morning OPD",
  today: "Monday, 30 November 2026",
  todayISO: "2026-11-30",
};

// A doctor or clinic owner can run several outlets (branches) under one account.
// Clinical and billing records will carry an outletId once the backend exists.
export type Outlet = {
  id: string;
  name: string;
  branch: string;
  address: string;
  session: string;
  hours: string;
  doctorIds: string[];
  openDays: number[]; // 0 = Sunday … 6 = Saturday
  appointmentsToday: number;
};

export const outlets: Outlet[] = [
  { id: "o1", name: "Sanjeevani Clinic", branch: "Main branch", address: "12 Park Street", session: "Morning OPD", hours: "9:00 AM – 1:00 PM", doctorIds: ["d1", "d2"], openDays: [1, 2, 3, 4, 5, 6], appointmentsToday: 28 },
  { id: "o2", name: "Sanjeevani Clinic", branch: "City Centre", address: "4th floor, Central Plaza", session: "Evening OPD", hours: "5:00 PM – 9:00 PM", doctorIds: ["d1"], openDays: [1, 2, 3, 4, 5], appointmentsToday: 14 },
  { id: "o3", name: "Sanjeevani Skin Care", branch: "Riverside", address: "8 Riverside Road", session: "Weekend clinic", hours: "Sat–Sun, 10:00 AM – 2:00 PM", doctorIds: ["d2"], openDays: [0, 6], appointmentsToday: 0 },
];

export const doctors: Doctor[] = [
  { id: "d1", name: "Dr. Anil Sharma", speciality: "General Medicine", room: "Room 1" },
  { id: "d2", name: "Dr. Meera Deshmukh", speciality: "Dermatology", room: "Room 2" },
];

const baseAudit = (name: string): AuditEntry[] => [
  { when: "2026-11-30 10:06", who: "Sana Khan (Receptionist)", action: `Checked in ${name} and added to queue` },
  { when: "2026-11-16 11:42", who: "Dr. Anil Sharma (Doctor)", action: "Signed consultation and prescription" },
  { when: "2026-11-16 11:20", who: "Dr. Anil Sharma (Doctor)", action: "Opened clinical record" },
];

export const patients: Patient[] = [
  {
    id: "p1",
    mrn: "SW-000124",
    name: "Aarav Patel",
    dob: "1992-03-14",
    age: 34,
    sex: "M",
    email: "aarav.patel@example.com",
    phone: "+44 7700 900101",
    bloodGroup: "B+",
    emergencyContact: { name: "Kavya Patel", relation: "Spouse", phone: "+44 7700 900102" },
    allergies: [{ substance: "Penicillin", reaction: "Hives and facial swelling", severity: "severe" }],
    problems: [
      { name: "Essential hypertension", icd: "I10", since: "2025-06", status: "active" },
      { name: "Viral fever", icd: "B34.9", since: "2026-10", status: "resolved" },
    ],
    medications: [{ name: "Telmisartan", strength: "40 mg", frequency: "1-0-0 (morning)", since: "2025-06-10", prescribedBy: "Dr. Anil Sharma" }],
    vitals: [
      { date: "2026-08-20", time: "10:12", systolic: 148, diastolic: 94, pulse: 82, tempF: 98.4, spo2: 98, weightKg: 76, heightCm: 175 },
      { date: "2026-10-12", time: "09:55", systolic: 142, diastolic: 90, pulse: 92, tempF: 101.2, spo2: 97, weightKg: 75, heightCm: 175 },
      { date: "2026-11-16", time: "11:18", systolic: 138, diastolic: 88, pulse: 78, tempF: 98.4, spo2: 98, weightKg: 74, heightCm: 175 },
    ],
    labs: [
      {
        test: "Serum creatinine",
        unit: "mg/dL",
        low: 0.7,
        high: 1.3,
        results: [
          { date: "2025-06-12", value: 0.9 },
          { date: "2026-02-18", value: 1.0 },
          { date: "2026-11-16", value: 1.0 },
        ],
      },
      {
        test: "Serum potassium",
        unit: "mmol/L",
        low: 3.5,
        high: 5.1,
        results: [
          { date: "2025-06-12", value: 4.2 },
          { date: "2026-02-18", value: 4.6 },
          { date: "2026-11-16", value: 4.9 },
        ],
      },
    ],
    documents: [
      { name: "Kidney function test - Nov 2026.pdf", kind: "Lab report", date: "2026-11-16", size: "212 KB" },
      { name: "ECG - Jun 2025.pdf", kind: "Imaging", date: "2025-06-10", size: "1.1 MB" },
    ],
    audit: baseAudit("Aarav Patel"),
    lastVisit: "2026-11-16",
    nextFollowUp: "2026-11-30",
    visits: [
      {
        date: "2026-11-16",
        doctorId: "d1",
        complaint: "Routine BP review",
        diagnosis: "Essential hypertension",
        icd: "I10",
        notes: "BP better on current dose. Continue telmisartan, reduce salt intake.",
        prescribed: ["Telmisartan 40 mg · 1-0-0 · 30 days"],
      },
      {
        date: "2026-10-12",
        doctorId: "d1",
        complaint: "Fever for 2 days, body ache",
        diagnosis: "Viral infection, unspecified",
        icd: "B34.9",
        notes: "Resolved after 3 days of paracetamol and fluids.",
        prescribed: ["Paracetamol 650 mg · SOS · 3 days"],
      },
    ],
  },
  {
    id: "p2",
    mrn: "SW-000131",
    name: "Sunita Verma",
    dob: "1974-07-02",
    age: 52,
    sex: "F",
    email: "sunita.verma@example.com",
    phone: "+44 7700 900111",
    bloodGroup: "O+",
    emergencyContact: { name: "Rakesh Verma", relation: "Husband", phone: "+44 7700 900112" },
    allergies: [],
    problems: [{ name: "Type 2 diabetes mellitus", icd: "E11.9", since: "2021-04", status: "active" }],
    medications: [
      { name: "Metformin", strength: "500 mg", frequency: "1-0-1 (morning & night)", since: "2021-04-20", prescribedBy: "Dr. Anil Sharma" },
      { name: "Atorvastatin", strength: "10 mg", frequency: "0-0-1 (night)", since: "2024-01-08", prescribedBy: "Dr. Anil Sharma" },
    ],
    vitals: [
      { date: "2026-05-04", time: "10:30", systolic: 130, diastolic: 82, pulse: 84, tempF: 98.2, spo2: 99, weightKg: 69, heightCm: 158 },
      { date: "2026-08-03", time: "10:05", systolic: 128, diastolic: 82, pulse: 80, tempF: 98.1, spo2: 99, weightKg: 67, heightCm: 158 },
      { date: "2026-11-02", time: "10:22", systolic: 126, diastolic: 80, pulse: 82, tempF: 98.2, spo2: 99, weightKg: 66, heightCm: 158 },
    ],
    labs: [
      {
        test: "HbA1c",
        unit: "%",
        low: 4.0,
        high: 5.6,
        results: [
          { date: "2025-11-10", value: 8.4 },
          { date: "2026-02-12", value: 7.9 },
          { date: "2026-05-04", value: 7.5 },
          { date: "2026-08-03", value: 7.2 },
        ],
      },
      {
        test: "Fasting glucose",
        unit: "mg/dL",
        low: 70,
        high: 99,
        results: [
          { date: "2026-02-12", value: 162 },
          { date: "2026-05-04", value: 148 },
          { date: "2026-08-03", value: 139 },
          { date: "2026-11-02", value: 131 },
        ],
      },
    ],
    documents: [{ name: "HbA1c - Aug 2026.pdf", kind: "Lab report", date: "2026-08-03", size: "180 KB" }],
    audit: baseAudit("Sunita Verma"),
    lastVisit: "2026-11-02",
    nextFollowUp: "2026-12-02",
    visits: [
      {
        date: "2026-11-02",
        doctorId: "d1",
        complaint: "Diabetes follow-up",
        diagnosis: "Type 2 diabetes mellitus without complications",
        icd: "E11.9",
        notes: "HbA1c due next month. Diet counselling given.",
        prescribed: ["Metformin 500 mg · 1-0-1 · 90 days", "Atorvastatin 10 mg · 0-0-1 · 90 days"],
      },
    ],
  },
  {
    id: "p3",
    mrn: "SW-000142",
    name: "Rahul Verma",
    dob: "1985-01-22",
    age: 41,
    sex: "M",
    email: "rahul.verma@example.com",
    phone: "+44 7700 900121",
    bloodGroup: "A+",
    emergencyContact: { name: "Anita Verma", relation: "Sister", phone: "+44 7700 900122" },
    allergies: [{ substance: "Sulfa drugs", reaction: "Skin rash", severity: "moderate" }],
    problems: [{ name: "Type 2 diabetes mellitus", icd: "E11.9", since: "2023-09", status: "controlled" }],
    medications: [{ name: "Metformin", strength: "500 mg", frequency: "1-0-1 (morning & night)", since: "2023-09-14", prescribedBy: "Dr. Anil Sharma" }],
    vitals: [
      { date: "2026-05-26", time: "09:40", systolic: 134, diastolic: 86, pulse: 78, tempF: 98.6, spo2: 98, weightKg: 85, heightCm: 178 },
      { date: "2026-11-24", time: "09:52", systolic: 130, diastolic: 84, pulse: 76, tempF: 98.6, spo2: 98, weightKg: 82, heightCm: 178 },
    ],
    labs: [
      {
        test: "HbA1c",
        unit: "%",
        low: 4.0,
        high: 5.6,
        results: [
          { date: "2026-05-26", value: 6.9 },
          { date: "2026-11-24", value: 6.6 },
        ],
      },
    ],
    documents: [],
    audit: baseAudit("Rahul Verma"),
    lastVisit: "2026-11-24",
    nextFollowUp: null,
    visits: [
      {
        date: "2026-11-24",
        doctorId: "d1",
        complaint: "Diabetes review",
        diagnosis: "Type 2 diabetes mellitus without complications",
        icd: "E11.9",
        notes: "Glucose log reviewed. Metformin dose unchanged.",
        prescribed: ["Metformin 500 mg · 1-0-1 · 90 days"],
      },
    ],
  },
  {
    id: "p4",
    mrn: "SW-000156",
    name: "Meena Joshi",
    dob: "1997-09-30",
    age: 29,
    sex: "F",
    email: "meena.joshi@example.com",
    phone: "+44 7700 900131",
    bloodGroup: "AB+",
    emergencyContact: { name: "Suresh Joshi", relation: "Father", phone: "+44 7700 900132" },
    allergies: [],
    problems: [{ name: "Acne vulgaris", icd: "L70.0", since: "2026-11", status: "active" }],
    medications: [{ name: "Adapalene gel", strength: "0.1%", frequency: "0-0-1 (night)", since: "2026-11-28", prescribedBy: "Dr. Meera Deshmukh" }],
    vitals: [{ date: "2026-11-28", time: "10:40", systolic: 116, diastolic: 74, pulse: 70, tempF: 98.0, spo2: 99, weightKg: 58, heightCm: 162 }],
    labs: [],
    documents: [],
    audit: baseAudit("Meena Joshi"),
    lastVisit: "2026-11-28",
    nextFollowUp: null,
    visits: [
      {
        date: "2026-11-28",
        doctorId: "d2",
        complaint: "Pimples on face for 3 months",
        diagnosis: "Acne vulgaris",
        icd: "L70.0",
        notes: "Started topical adapalene. Review in 4 weeks.",
        prescribed: ["Adapalene gel 0.1% · night · 4 weeks"],
      },
    ],
  },
  {
    id: "p5",
    mrn: "SW-000163",
    name: "Imran Khan",
    dob: "1963-12-05",
    age: 63,
    sex: "M",
    email: "imran.khan@example.com",
    phone: "+44 7700 900141",
    bloodGroup: "O-",
    emergencyContact: { name: "Farah Khan", relation: "Daughter", phone: "+44 7700 900142" },
    allergies: [{ substance: "Aspirin", reaction: "Wheezing", severity: "severe" }],
    problems: [
      { name: "Essential hypertension", icd: "I10", since: "2018-03", status: "active" },
      { name: "Chronic ischaemic heart disease", icd: "I25.9", since: "2022-07", status: "controlled" },
    ],
    medications: [
      { name: "Amlodipine", strength: "5 mg", frequency: "1-0-0 (morning)", since: "2018-03-12", prescribedBy: "Dr. Anil Sharma" },
      { name: "Atorvastatin", strength: "20 mg", frequency: "0-0-1 (night)", since: "2022-07-19", prescribedBy: "Dr. Anil Sharma" },
    ],
    vitals: [
      { date: "2026-06-18", time: "10:10", systolic: 136, diastolic: 86, pulse: 84, tempF: 98.4, spo2: 97, weightKg: 80, heightCm: 170 },
      { date: "2026-09-21", time: "10:25", systolic: 140, diastolic: 88, pulse: 86, tempF: 98.3, spo2: 97, weightKg: 80, heightCm: 170 },
      { date: "2026-11-20", time: "10:15", systolic: 142, diastolic: 90, pulse: 88, tempF: 98.4, spo2: 97, weightKg: 79, heightCm: 170 },
    ],
    labs: [
      {
        test: "LDL cholesterol",
        unit: "mg/dL",
        low: 0,
        high: 100,
        results: [
          { date: "2025-12-01", value: 118 },
          { date: "2026-06-18", value: 96 },
        ],
      },
    ],
    documents: [{ name: "Cardiology referral - Jul 2022.pdf", kind: "Referral letter", date: "2022-07-19", size: "96 KB" }],
    audit: baseAudit("Imran Khan"),
    lastVisit: "2026-11-20",
    nextFollowUp: "2026-12-04",
    visits: [
      {
        date: "2026-11-20",
        doctorId: "d1",
        complaint: "BP review, mild headache",
        diagnosis: "Essential hypertension",
        icd: "I10",
        notes: "BP slightly high. Dose review at next visit.",
        prescribed: ["Amlodipine 5 mg · 1-0-0 · 30 days", "Atorvastatin 20 mg · 0-0-1 · 30 days"],
      },
    ],
  },
  {
    id: "p6",
    mrn: "SW-000171",
    name: "Priya Nair",
    dob: "1990-04-18",
    age: 36,
    sex: "F",
    email: "priya.nair@example.com",
    phone: "+44 7700 900151",
    bloodGroup: "B-",
    emergencyContact: { name: "Arjun Nair", relation: "Brother", phone: "+44 7700 900152" },
    allergies: [],
    problems: [{ name: "Migraine, unspecified", icd: "G43.9", since: "2024-02", status: "active" }],
    medications: [],
    vitals: [{ date: "2026-11-11", time: "11:05", systolic: 118, diastolic: 76, pulse: 72, tempF: 98.1, spo2: 99, weightKg: 61, heightCm: 165 }],
    labs: [],
    documents: [],
    audit: baseAudit("Priya Nair"),
    lastVisit: "2026-11-11",
    nextFollowUp: null,
    visits: [
      {
        date: "2026-11-11",
        doctorId: "d1",
        complaint: "Recurring headaches, twice a week",
        diagnosis: "Migraine, unspecified",
        icd: "G43.9",
        notes: "Preventive therapy discussed. Maintain headache diary.",
        prescribed: ["Paracetamol 650 mg · SOS · 10 days"],
      },
    ],
  },
];

export const queue: QueueEntry[] = [
  // Main branch, morning OPD
  { id: "q1", outletId: "o1", token: "T-12", patientId: "p1", doctorId: "d1", reason: "Follow-up", arrivedAt: "10:05", status: "in-room" },
  { id: "q2", outletId: "o1", token: "T-13", patientId: "p2", doctorId: "d1", reason: "General OPD", arrivedAt: "10:18", status: "waiting" },
  { id: "q3", outletId: "o1", token: "T-14", patientId: "p4", doctorId: "d2", reason: "Skin review", arrivedAt: "10:22", status: "waiting" },
  { id: "q4", outletId: "o1", token: "T-15", patientId: "p5", doctorId: "d1", reason: "BP check", arrivedAt: "10:30", status: "waiting" },
  { id: "q5", outletId: "o1", token: "T-11", patientId: "p3", doctorId: "d1", reason: "Diabetes review", arrivedAt: "09:50", status: "done" },
  { id: "q6", outletId: "o1", token: "T-16", patientId: "p6", doctorId: "d1", reason: "Migraine", arrivedAt: "10:41", status: "waiting" },
  // City Centre, evening OPD
  { id: "q7", outletId: "o2", token: "E-03", patientId: "p5", doctorId: "d1", reason: "Chest discomfort review", arrivedAt: "17:10", status: "in-room" },
  { id: "q8", outletId: "o2", token: "E-04", patientId: "p6", doctorId: "d1", reason: "Headache", arrivedAt: "17:25", status: "waiting" },
  { id: "q9", outletId: "o2", token: "E-01", patientId: "p2", doctorId: "d1", reason: "Sugar report review", arrivedAt: "17:02", status: "done" },
  // Riverside is a weekend clinic, so its queue is empty on a Monday.
];

export const invoices: Invoice[] = [
  { id: "INV-1042", outletId: "o1", patientId: "p1", date: "2026-11-30", items: [{ label: "Consultation", amount: 600 }], status: "paid", paid: 600, method: "UPI" },
  { id: "INV-1041", outletId: "o1", patientId: "p3", date: "2026-11-30", items: [{ label: "Consultation", amount: 600 }, { label: "HbA1c test", amount: 450 }], status: "partial", paid: 600, method: "Cash" },
  { id: "INV-1044", outletId: "o2", patientId: "p2", date: "2026-11-30", items: [{ label: "Consultation", amount: 600 }], status: "paid", paid: 600, method: "Card" },
  { id: "INV-1039", outletId: "o1", patientId: "p2", date: "2026-11-29", items: [{ label: "Consultation", amount: 600 }], status: "due", paid: 0, method: null },
  { id: "INV-1038", outletId: "o1", patientId: "p5", date: "2026-11-29", items: [{ label: "Consultation", amount: 600 }, { label: "ECG", amount: 350 }], status: "paid", paid: 950, method: "UPI" },
  { id: "INV-1040", outletId: "o3", patientId: "p4", date: "2026-11-28", items: [{ label: "Skin consultation", amount: 800 }], status: "paid", paid: 800, method: "Card" },
  { id: "INV-1037", outletId: "o3", patientId: "p4", date: "2026-11-28", items: [{ label: "Chemical peel session", amount: 1500 }], status: "partial", paid: 1000, method: "UPI" },
  { id: "INV-1036", outletId: "o2", patientId: "p5", date: "2026-11-25", items: [{ label: "Consultation", amount: 600 }], status: "paid", paid: 600, method: "Cash" },
  { id: "INV-1035", outletId: "o2", patientId: "p6", date: "2026-11-24", items: [{ label: "Consultation", amount: 600 }], status: "due", paid: 0, method: null },
  { id: "INV-1021", outletId: "o1", patientId: "p1", date: "2026-11-16", items: [{ label: "Consultation", amount: 600 }, { label: "Kidney function test", amount: 550 }], status: "partial", paid: 600, method: "Card" },
  { id: "INV-0987", outletId: "o1", patientId: "p1", date: "2026-10-12", items: [{ label: "Consultation", amount: 600 }], status: "paid", paid: 600, method: "Cash" },
];

export const getPatient = (id: string) => patients.find((p) => p.id === id);
export const getDoctor = (id: string) => doctors.find((d) => d.id === id);
export const patientName = (id: string) => getPatient(id)?.name ?? "Unknown patient";
export const invoiceTotal = (inv: Invoice) => inv.items.reduce((sum, i) => sum + i.amount, 0);
export const bmi = (weightKg: number, heightCm: number) => (heightCm > 0 ? weightKg / (heightCm / 100) ** 2 : 0);

export type RoleKey = "owner" | "doctor" | "reception" | "admin";
export type StaffStatus = "active" | "invited" | "inactive";
export type StaffMember = { id: string; name: string; email: string; role: RoleKey; dept: string; status: StaffStatus; lastActive: string };

export const roleLabels: Record<RoleKey, string> = {
  owner: "Clinic owner",
  doctor: "Doctor",
  reception: "Receptionist",
  admin: "Clinic administrator",
};

export const staff: StaffMember[] = [
  { id: "s1", name: "Dr. Anil Sharma", email: "anil.sharma@example.com", role: "owner", dept: "General Medicine", status: "active", lastActive: "Now" },
  { id: "s2", name: "Dr. Meera Deshmukh", email: "meera.deshmukh@example.com", role: "doctor", dept: "Dermatology", status: "active", lastActive: "10 min ago" },
  { id: "s3", name: "Sana Khan", email: "sana.khan@example.com", role: "reception", dept: "Front desk", status: "active", lastActive: "2 min ago" },
  { id: "s4", name: "Vikram Rao", email: "vikram.rao@example.com", role: "admin", dept: "Operations", status: "active", lastActive: "Yesterday" },
  { id: "s5", name: "Neha Iyer", email: "neha.iyer@example.com", role: "reception", dept: "Front desk", status: "invited", lastActive: "Invite sent 28 Nov" },
  { id: "s6", name: "Dr. Rohan Mehta", email: "rohan.mehta@example.com", role: "doctor", dept: "General Medicine", status: "inactive", lastActive: "Left 15 Oct" },
];

export const permissions: { label: string; grants: Record<RoleKey, boolean> }[] = [
  { label: "Register and search patients", grants: { owner: true, doctor: true, reception: true, admin: true } },
  { label: "Manage queue and appointments", grants: { owner: true, doctor: true, reception: true, admin: true } },
  { label: "View clinical records", grants: { owner: true, doctor: true, reception: false, admin: false } },
  { label: "Write consultations and prescriptions", grants: { owner: true, doctor: true, reception: false, admin: false } },
  { label: "Create invoices and record payments", grants: { owner: true, doctor: false, reception: true, admin: true } },
  { label: "View reports and analytics", grants: { owner: true, doctor: false, reception: false, admin: true } },
  { label: "Manage staff and roles", grants: { owner: true, doctor: false, reception: false, admin: false } },
  { label: "Clinic settings and subscription", grants: { owner: true, doctor: false, reception: false, admin: false } },
];
