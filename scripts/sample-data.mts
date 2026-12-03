/**
 * Adds sample staff, patients and appointments to one clinic so the screens have something to show.
 *
 *   npx --yes tsx --env-file=.env.local scripts/sample-data.mts            add the sample data (replaces any earlier sample data)
 *   npx --yes tsx --env-file=.env.local scripts/sample-data.mts --remove   remove the sample data only
 *
 * Everything added here is marked so it can be removed without touching real records:
 *   - staff and their emails end in @example.com. Each gets a login with a random password that is never shown,
 *     so nobody can sign in as them. --remove deletes those logins too.
 *   - patients have MRNs starting with SAMPLE-
 *   - appointments have the note "Sample data for checking"
 */
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomBytes, randomInt } from "node:crypto";

const CLINIC_NAME = "Rahul Raj";
const TIME_ZONE = "Asia/Kolkata";
const MARK_DOMAIN = "@example.com";
const MRN_PREFIX = "SAMPLE-";
const NOTE = "Sample data for checking";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter: new PrismaPg(pool) });

/** Today's date in the clinic's time zone, YYYY-MM-DD. */
function clinicToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** A moment in the clinic's time zone (India has no daylight saving, so a fixed offset is exact). */
function at(day: string, hhmm: string): Date {
  return new Date(`${day}T${hhmm}:00+05:30`);
}

function daysAgo(n: number, hhmm = "10:00"): Date {
  return at(addDays(clinicToday(), -n), hhmm);
}

async function findClinic() {
  const clinics = await db.workspace.findMany({ where: { name: CLINIC_NAME }, select: { id: true, name: true, timeZone: true } });
  if (clinics.length !== 1) throw new Error(`Expected exactly one clinic named "${CLINIC_NAME}", found ${clinics.length}.`);
  const clinic = clinics[0];
  if (clinic.timeZone !== TIME_ZONE) throw new Error(`This script assumes the clinic time zone is ${TIME_ZONE}; the clinic uses ${clinic.timeZone}.`);
  return clinic;
}

/** Removes everything this script added to the clinic. Safe to run when nothing was added. */
async function removeSample(workspaceId: number, admin: SupabaseClient) {
  const appointments = await db.appointment.deleteMany({ where: { workspaceId, note: NOTE } });
  const patients = await db.patient.deleteMany({ where: { workspaceId, mrn: { startsWith: MRN_PREFIX } } });
  const members = await db.membership.deleteMany({ where: { workspaceId, profile: { email: { endsWith: MARK_DOMAIN } } } });
  const orphans = await db.profile.findMany({ where: { email: { endsWith: MARK_DOMAIN }, memberships: { none: {} } }, select: { id: true } });
  await db.profile.deleteMany({ where: { id: { in: orphans.map((o) => o.id) } } });
  let logins = 0;
  for (const o of orphans) {
    const { error } = await admin.auth.admin.deleteUser(o.id);
    if (!error) logins++;
  }
  return { appointments: appointments.count, patients: patients.count, staff: members.count, profiles: orphans.length, logins };
}

async function addSample(workspaceId: number, outletId: string, ownerDoctorId: string, admin: SupabaseClient) {
  const today = clinicToday();
  const tomorrow = addDays(today, 1);

  // Staff: two doctors, two receptionists and an administrator. Each is joined to the main branch.
  const staffSpec = [
    { name: "Dr. Priya Sharma", email: "priya.sharma" + MARK_DOMAIN, phone: "+919900000001", role: "DOCTOR" as const, department: null, speciality: "Cardiology" },
    { name: "Dr. Rohan Mehta", email: "rohan.mehta" + MARK_DOMAIN, phone: "+919900000002", role: "DOCTOR" as const, department: null, speciality: "Dermatology" },
    { name: "Kavya Nair", email: "kavya.nair" + MARK_DOMAIN, phone: "+919900000003", role: "RECEPTIONIST" as const, department: "Front desk", speciality: null },
    { name: "Sanjay Gupta", email: "sanjay.gupta" + MARK_DOMAIN, phone: "+919900000004", role: "RECEPTIONIST" as const, department: "Front desk", speciality: null },
    { name: "Neha Iyer", email: "neha.iyer" + MARK_DOMAIN, phone: "+919900000005", role: "ADMIN" as const, department: "Administration", speciality: null },
  ];
  const doctorIds: string[] = [];
  for (const s of staffSpec) {
    // Profiles belong to a sign-in login, so one is created. Its password is random and never shown.
    const login = await admin.auth.admin.createUser({
      email: s.email,
      password: randomBytes(24).toString("base64url") + "Aa1!",
      email_confirm: true,
      user_metadata: { full_name: s.name, sample_data: true },
    });
    if (login.error || !login.data.user) throw new Error(`Could not create the login for ${s.email}: ${login.error?.message ?? "unknown error"}`);
    const profile = await db.profile.create({ data: { id: login.data.user.id, email: s.email, fullName: s.name, phone: s.phone } });
    const membership = await db.membership.create({
      data: {
        workspaceId,
        profileId: profile.id,
        role: s.role,
        status: "ACTIVE",
        department: s.department,
        onboardedAt: new Date(),
        outlets: { create: [{ workspaceId, outletId }] },
      },
      select: { id: true },
    });
    if (s.speciality) {
      const doctor = await db.doctorProfile.create({ data: { workspaceId, membershipId: membership.id, speciality: s.speciality } });
      doctorIds.push(doctor.id);
    }
  }
  const [priya, rohan] = doctorIds;

  // Patients, each with a little history: allergy, problem, medicine and recent vitals.
  const patients = [
    {
      mrn: `${MRN_PREFIX}0001`, fullName: "Asha Verma", dob: "1988-04-12", sex: "FEMALE" as const, email: "asha.verma" + MARK_DOMAIN,
      phone: "+919900000101", bloodGroup: "B+", emergencyName: "Rohit Verma", emergencyRelation: "Spouse", emergencyPhone: "+919900000201",
      allergy: { substance: "Penicillin", reaction: "Rash", severity: "MODERATE" as const },
      problem: { name: "High blood pressure", icdCode: "I10", since: "2021", status: "CONTROLLED" as const },
      medication: { name: "Amlodipine", strength: "5 mg", frequency: "Once daily", startedOn: "2021-06-01" },
      vitals: [{ days: 14, systolic: 142, diastolic: 90, pulse: 78, weightKg: 68.5, heightCm: 160, temperatureF: 98.4, spo2: 98 }, { days: 3, systolic: 134, diastolic: 86, pulse: 76, weightKg: 68.0, heightCm: 160, temperatureF: 98.2, spo2: 99 }],
    },
    {
      mrn: `${MRN_PREFIX}0002`, fullName: "Vikram Rao", dob: "1979-09-03", sex: "MALE" as const, email: "vikram.rao" + MARK_DOMAIN,
      phone: "+919900000102", bloodGroup: "O+", emergencyName: "Lakshmi Rao", emergencyRelation: "Sister", emergencyPhone: "+919900000202",
      allergy: null,
      problem: { name: "Type 2 diabetes", icdCode: "E11", since: "2018", status: "ACTIVE" as const },
      medication: { name: "Metformin", strength: "500 mg", frequency: "Twice daily with meals", startedOn: "2018-03-15" },
      vitals: [{ days: 5, systolic: 128, diastolic: 82, pulse: 84, weightKg: 82.4, heightCm: 175, temperatureF: 98.6, spo2: 97 }],
    },
    {
      mrn: `${MRN_PREFIX}0003`, fullName: "Meera Joshi", dob: "1995-01-22", sex: "FEMALE" as const, email: "meera.joshi" + MARK_DOMAIN,
      phone: "+919900000103", bloodGroup: "O+", emergencyName: "Sunil Joshi", emergencyRelation: "Father", emergencyPhone: "+919900000203",
      allergy: { substance: "Sulfa drugs", reaction: "Hives", severity: "MODERATE" as const },
      problem: { name: "Asthma", icdCode: "J45", since: "2010", status: "CONTROLLED" as const },
      medication: { name: "Salbutamol inhaler", strength: "100 mcg", frequency: "As needed", startedOn: "2010-01-01" },
      vitals: [{ days: 9, systolic: 116, diastolic: 74, pulse: 72, weightKg: 58.0, heightCm: 162, temperatureF: 98.1, spo2: 99 }],
    },
    {
      mrn: `${MRN_PREFIX}0004`, fullName: "Arjun Desai", dob: "1962-07-30", sex: "MALE" as const, email: "arjun.desai" + MARK_DOMAIN,
      phone: "+919900000104", bloodGroup: "A-", emergencyName: "Anita Desai", emergencyRelation: "Wife", emergencyPhone: "+919900000204",
      allergy: null,
      problem: { name: "High cholesterol", icdCode: "E78", since: "2019", status: "ACTIVE" as const },
      medication: { name: "Atorvastatin", strength: "20 mg", frequency: "Once daily at night", startedOn: "2019-08-10" },
      vitals: [{ days: 21, systolic: 138, diastolic: 88, pulse: 80, weightKg: 79.2, heightCm: 172, temperatureF: 98.5, spo2: 98 }],
    },
    {
      mrn: `${MRN_PREFIX}0005`, fullName: "Nisha Kulkarni", dob: "1990-11-05", sex: "FEMALE" as const, email: "nisha.kulkarni" + MARK_DOMAIN,
      phone: "+919900000105", bloodGroup: "AB+", emergencyName: "Prakash Kulkarni", emergencyRelation: "Brother", emergencyPhone: "+919900000205",
      allergy: { substance: "Latex", reaction: "Itching", severity: "MILD" as const },
      problem: null,
      medication: null,
      vitals: [{ days: 2, systolic: 118, diastolic: 76, pulse: 70, weightKg: 61.0, heightCm: 165, temperatureF: 98.0, spo2: 99 }],
    },
  ];

  const patientIds: string[] = [];
  for (const p of patients) {
    const created = await db.patient.create({
      data: {
        workspaceId,
        mrn: p.mrn,
        portalCode: String(randomInt(10000000, 100000000)),
        fullName: p.fullName,
        dateOfBirth: new Date(`${p.dob}T00:00:00Z`),
        sex: p.sex,
        email: p.email,
        phone: p.phone,
        bloodGroup: p.bloodGroup,
        emergencyName: p.emergencyName,
        emergencyRelation: p.emergencyRelation,
        emergencyPhone: p.emergencyPhone,
      },
      select: { id: true },
    });
    patientIds.push(created.id);
    if (p.allergy) await db.allergy.create({ data: { workspaceId, patientId: created.id, ...p.allergy } });
    if (p.problem) await db.problem.create({ data: { workspaceId, patientId: created.id, ...p.problem } });
    if (p.medication) {
      await db.medication.create({
        data: { workspaceId, patientId: created.id, name: p.medication.name, strength: p.medication.strength, frequency: p.medication.frequency, startedOn: new Date(`${p.medication.startedOn}T00:00:00Z`) },
      });
    }
    for (const v of p.vitals) {
      await db.vitalsReading.create({
        data: {
          workspaceId,
          patientId: created.id,
          recordedAt: daysAgo(v.days, "10:30"),
          systolic: v.systolic,
          diastolic: v.diastolic,
          pulse: v.pulse,
          weightKg: v.weightKg,
          heightCm: v.heightCm,
          temperatureF: v.temperatureF,
          spo2: v.spo2,
        },
      });
    }
  }
  const [asha, vikram, meera, arjun, nisha] = patientIds;

  // Appointments: a mix of statuses, sources and visit modes, for the doctors above.
  const ownerDoctor = ownerDoctorId;
  const appointments = [
    { day: today, start: "10:00", end: "10:20", doctorId: ownerDoctor, outletId, patientId: asha, mode: "IN_CLINIC" as const, status: "CONFIRMED" as const, source: "FRONT_DESK" as const },
    { day: tomorrow, start: "11:00", end: "11:30", doctorId: priya, outletId, patientId: vikram, mode: "IN_CLINIC" as const, status: "PENDING_APPROVAL" as const, source: "ONLINE" as const, guest: { name: "Vikram Rao", email: "vikram.rao" + MARK_DOMAIN, phone: "+919900000102" } },
    { day: addDays(today, 2), start: "15:00", end: "15:20", doctorId: rohan, outletId: null, patientId: meera, mode: "VIDEO" as const, status: "CONFIRMED" as const, source: "PATIENT_PORTAL" as const },
    { day: addDays(today, 3), start: "09:30", end: "09:45", doctorId: ownerDoctor, outletId: null, patientId: arjun, mode: "PHONE" as const, status: "CONFIRMED" as const, source: "FRONT_DESK" as const },
    { day: addDays(today, -1), start: "16:00", end: "16:20", doctorId: priya, outletId, patientId: nisha, mode: "IN_CLINIC" as const, status: "COMPLETED" as const, source: "FRONT_DESK" as const },
  ];
  for (const a of appointments) {
    await db.appointment.create({
      data: {
        workspaceId,
        outletId: a.outletId,
        doctorId: a.doctorId,
        patientId: a.patientId,
        mode: a.mode,
        startsAt: at(a.day, a.start),
        endsAt: at(a.day, a.end),
        status: a.status,
        source: a.source,
        guestName: a.guest?.name ?? null,
        guestEmail: a.guest?.email ?? null,
        guestPhone: a.guest?.phone ?? null,
        note: NOTE,
      },
    });
  }

  return { staff: staffSpec.length, patients: patients.length, appointments: appointments.length };
}

async function main() {
  const removeOnly = process.argv.includes("--remove");
  const clinic = await findClinic();
  console.log(`Clinic: ${clinic.name} (id ${clinic.id})`);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!supabaseUrl) throw new Error("NEXT_PUBLIC_SUPABASE_URL is empty in .env.local.");
  if (!serviceKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY is empty in .env.local. Paste the service_role key from Supabase (Project Settings > API), then run the script again.");
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const removed = await removeSample(clinic.id, admin);
  console.log(`Removed earlier sample data: ${JSON.stringify(removed)}`);
  if (removeOnly) return;

  const outlet = await db.outlet.findFirst({ where: { workspaceId: clinic.id, archivedAt: null }, orderBy: { createdAt: "asc" }, select: { id: true } });
  if (!outlet) throw new Error("This clinic has no active branch yet. Finish the clinic setup first.");
  const owner = await db.doctorProfile.findFirst({ where: { workspaceId: clinic.id, membership: { role: "OWNER", status: "ACTIVE" } }, select: { id: true } });
  if (!owner) throw new Error("The owner has no doctor profile, so appointments cannot be added for them.");

  const added = await addSample(clinic.id, outlet.id, owner.id, admin);
  console.log(`Added sample data: ${JSON.stringify(added)}`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
    await pool.end();
  });
