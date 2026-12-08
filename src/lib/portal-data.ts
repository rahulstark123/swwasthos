import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { plainFrequency } from "@/lib/portal-format";
import { ACTIVE_RECORD_COOKIE } from "@/lib/portal-records";

/**
 * The signed-in patient's own record, read from the database. A patient only ever sees the record
 * linked to their login (PatientAccount). Returns null when the login is not linked to a record yet.
 */

export type PortalAppointment = {
  id: string;
  date: string; // YYYY-MM-DD in the clinic's time zone
  time: string; // HH:mm in the clinic's time zone
  doctorName: string;
  speciality: string;
  outletName: string | null;
  reason: string;
  status: "confirmed" | "requested" | "payment_due" | "completed" | "missed" | "cancelled";
};

export type PortalPrescription = {
  id: string;
  date: string;
  doctorName: string;
  speciality: string;
  reason: string;
  items: { medicine: string; how: string; duration: string }[];
};

export type PortalView = {
  patient: { id: string; name: string; mrn: string; clinicName: string; bookingSlug: string | null; currency: string; dateFormat: string };
  todayISO: string;
  upcoming: PortalAppointment[];
  past: PortalAppointment[];
  doctors: { id: string; name: string; speciality: string }[];
  prescriptions: PortalPrescription[];
  medications: { name: string; strength: string; how: string; since: string | null }[];
  allergies: { substance: string; reaction: string; severity: string }[];
  problems: { name: string; since: string; status: "active" | "controlled" | "resolved" }[];
  vitals: { date: string; systolic: number | null; diastolic: number | null; pulse: number | null; tempF: number | null; spo2: number | null; weightKg: number | null; heightCm: number | null }[];
  labs: { test: string; unit: string; low: number | null; high: number | null; results: { date: string; value: number }[] }[];
  invoices: { id: string; number: string; date: string; total: number; paid: number; method: string | null; items: { label: string; amount: number }[] }[];
};

/** Date and time of a moment, as the clinic's clocks show it. Done on the server so both sides agree. */
function zoned(d: Date, timeZone: string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

const apptStatus: Record<string, PortalAppointment["status"]> = {
  PENDING_APPROVAL: "requested",
  CONFIRMED: "confirmed",
  CHECKED_IN: "confirmed",
  COMPLETED: "completed",
  NO_SHOW: "missed",
  CANCELLED: "cancelled",
};

/** What the patient sees for a visit. A visit that is booked but not yet paid for is shown as payment due. */
function portalStatus(status: string, paymentStatus: string): PortalAppointment["status"] {
  if (status === "CONFIRMED" && paymentStatus === "AWAITING_PAYMENT") return "payment_due";
  if (status === "CONFIRMED" && paymentStatus === "PROOF_SUBMITTED") return "requested";
  return apptStatus[status] ?? "confirmed";
}

const paymentWords: Record<string, string> = {
  CASH: "cash",
  CARD: "card",
  UPI_WALLET: "UPI or wallet",
  BANK_TRANSFER: "bank transfer",
  OTHER: "other",
};

const problemWords: Record<string, "active" | "controlled" | "resolved"> = { ACTIVE: "active", CONTROLLED: "controlled", RESOLVED: "resolved" };

const dayOf = (d: Date | null | undefined, tz: string) => (d ? zoned(d, tz).date : null);

/** Every patient record linked to this login, oldest link first. */
export const linkedRecordsFor = cache(async (profileId: string): Promise<{ patientId: string; clinicName: string; mrn: string }[]> => {
  const accounts = await db.patientAccount.findMany({
    where: { profileId },
    orderBy: { createdAt: "asc" },
    select: { patientId: true, workspace: { select: { name: true } }, patient: { select: { mrn: true } } },
  });
  return accounts.map((a) => ({ patientId: a.patientId, clinicName: a.workspace.name, mrn: a.patient.mrn }));
});

/** The record to show: the one the patient picked, or the first linked record. */
async function activePatientIdFor(profileId: string): Promise<string | null> {
  const records = await linkedRecordsFor(profileId);
  if (records.length === 0) return null;
  const picked = (await cookies()).get(ACTIVE_RECORD_COOKIE)?.value;
  return records.find((r) => r.patientId === picked)?.patientId ?? records[0].patientId;
}

export const portalFor = cache(async (profileId: string): Promise<PortalView | null> => {
  const patientId = await activePatientIdFor(profileId);
  if (!patientId) return null;
  const account = await db.patientAccount.findFirst({
    where: { profileId, patientId },
    select: {
      workspaceId: true,
      workspace: { select: { name: true, timeZone: true, bookingSlug: true, currency: true, dateFormat: true } },
      patient: { select: { id: true, fullName: true, mrn: true } },
    },
  });
  if (!account) return null;

  const { workspaceId, workspace } = account;
  const tz = workspace.timeZone;
  const now = new Date();
  const todayISO = zoned(now, tz).date;

  const [appointments, signed, medications, allergies, problems, vitals, labs, invoices, doctors] = await Promise.all([
    db.appointment.findMany({
      where: { workspaceId, patientId },
      orderBy: { startsAt: "asc" },
      take: 200,
      select: {
        id: true,
        startsAt: true,
        status: true,
        paymentStatus: true,
        note: true,
        outlet: { select: { name: true, branch: true } },
        doctor: { select: { speciality: true, membership: { select: { profile: { select: { fullName: true } } } } } },
      },
    }),
    db.encounter.findMany({
      where: { workspaceId, patientId, signedAt: { not: null }, prescription: { isNot: null } },
      orderBy: { signedAt: "desc" },
      take: 50,
      select: {
        id: true,
        signedAt: true,
        chiefComplaint: true,
        doctor: { select: { speciality: true, membership: { select: { profile: { select: { fullName: true } } } } } },
        prescription: { select: { items: { orderBy: { position: "asc" }, select: { drugName: true, strength: true, frequency: true, duration: true } } } },
      },
    }),
    db.medication.findMany({
      where: { workspaceId, patientId, stoppedOn: null },
      orderBy: { name: "asc" },
      select: { name: true, strength: true, frequency: true, startedOn: true },
    }),
    db.allergy.findMany({ where: { workspaceId, patientId }, orderBy: { recordedAt: "asc" }, select: { substance: true, reaction: true, severity: true } }),
    db.problem.findMany({ where: { workspaceId, patientId }, orderBy: { name: "asc" }, select: { name: true, since: true, status: true } }),
    db.vitalsReading.findMany({
      where: { workspaceId, patientId },
      orderBy: { recordedAt: "desc" },
      take: 12,
      select: { recordedAt: true, systolic: true, diastolic: true, pulse: true, temperatureF: true, spo2: true, weightKg: true, heightCm: true },
    }),
    db.labResult.findMany({
      where: { workspaceId, patientId },
      orderBy: { takenAt: "asc" },
      take: 300,
      select: { test: true, unit: true, value: true, refLow: true, refHigh: true, takenAt: true },
    }),
    db.invoice.findMany({
      where: { workspaceId, patientId, status: { in: ["ISSUED", "PARTIALLY_PAID", "PAID"] } },
      orderBy: { issuedAt: "desc" },
      take: 50,
      select: {
        id: true,
        number: true,
        issuedAt: true,
        total: true,
        amountPaid: true,
        items: { orderBy: { id: "asc" }, select: { label: true, amount: true } },
        payments: { orderBy: { paidAt: "desc" }, take: 1, select: { method: true } },
      },
    }),
    db.doctorProfile.findMany({
      where: { workspaceId, membership: { status: "ACTIVE" } },
      orderBy: { speciality: "asc" },
      select: { id: true, speciality: true, membership: { select: { profile: { select: { fullName: true } } } } },
    }),
  ]);

  const appt = (a: (typeof appointments)[number]): PortalAppointment => {
    const when = zoned(a.startsAt, tz);
    return {
      id: a.id,
      date: when.date,
      time: when.time,
      doctorName: a.doctor.membership.profile.fullName,
      speciality: a.doctor.speciality,
      outletName: a.outlet ? (a.outlet.branch ? `${a.outlet.name} · ${a.outlet.branch}` : a.outlet.name) : null,
      reason: a.note?.trim() || "Visit",
      status: portalStatus(a.status, a.paymentStatus),
    };
  };
  const allAppts = appointments.map(appt);
  const upcoming = allAppts.filter((a) => a.date >= todayISO && (a.status === "confirmed" || a.status === "requested" || a.status === "payment_due"));
  const past = allAppts.filter((a) => !upcoming.includes(a)).reverse();

  // Labs grouped by test, oldest first. The normal range is the same for each result of a test.
  const labGroups = new Map<string, PortalView["labs"][number]>();
  for (const r of labs) {
    const group = labGroups.get(r.test) ?? { test: r.test, unit: r.unit ?? "", low: r.refLow === null ? null : Number(r.refLow), high: r.refHigh === null ? null : Number(r.refHigh), results: [] };
    group.results.push({ date: zoned(r.takenAt, tz).date, value: Number(r.value) });
    labGroups.set(r.test, group);
  }

  return {
    patient: { id: patientId, name: account.patient.fullName, mrn: account.patient.mrn, clinicName: workspace.name, bookingSlug: workspace.bookingSlug, currency: workspace.currency, dateFormat: workspace.dateFormat },
    todayISO,
    upcoming,
    past,
    doctors: doctors.map((d) => ({ id: d.id, name: d.membership.profile.fullName, speciality: d.speciality })),
    prescriptions: signed.map((e) => {
      const when = zoned(e.signedAt as Date, tz);
      return {
        id: e.id,
        date: when.date,
        doctorName: e.doctor.membership.profile.fullName,
        speciality: e.doctor.speciality,
        reason: e.chiefComplaint?.trim() || "Consultation",
        items: (e.prescription?.items ?? []).map((i) => ({
          medicine: i.strength ? `${i.drugName} ${i.strength}` : i.drugName,
          how: plainFrequency(i.frequency),
          duration: i.duration ?? "",
        })),
      };
    }),
    medications: medications.map((m) => ({ name: m.name, strength: m.strength ?? "", how: m.frequency ? plainFrequency(m.frequency) : "", since: dayOf(m.startedOn, tz) })),
    allergies: allergies.map((a) => ({ substance: a.substance, reaction: a.reaction ?? "", severity: a.severity })),
    problems: problems.map((p) => ({ name: p.name, since: p.since ?? "", status: problemWords[p.status] ?? "active" })),
    vitals: vitals
      .reverse()
      .map((v) => ({
        date: zoned(v.recordedAt, tz).date,
        systolic: v.systolic,
        diastolic: v.diastolic,
        pulse: v.pulse,
        tempF: v.temperatureF === null ? null : Number(v.temperatureF),
        spo2: v.spo2,
        weightKg: v.weightKg === null ? null : Number(v.weightKg),
        heightCm: v.heightCm === null ? null : Number(v.heightCm),
      })),
    labs: Array.from(labGroups.values()),
    invoices: invoices.map((i) => ({
      id: i.id,
      number: i.number,
      date: zoned(i.issuedAt, tz).date,
      total: Number(i.total),
      paid: Number(i.amountPaid),
      method: i.payments[0] ? paymentWords[i.payments[0].method] ?? null : null,
      items: i.items.map((it) => ({ label: it.label, amount: Number(it.amount) })),
    })),
  };
});
