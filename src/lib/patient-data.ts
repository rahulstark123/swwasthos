import "server-only";
import { db } from "@/lib/db";
import type { PatientPage, PatientRow } from "@/lib/patient-types";

const SEX_LABEL: Record<string, string> = { FEMALE: "Female", MALE: "Male", OTHER: "Other", UNKNOWN: "" };

/** Whole years between the date of birth and today. */
export function ageFrom(dateOfBirth: Date | null): number | null {
  if (!dateOfBirth) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < dateOfBirth.getUTCMonth() ||
    (now.getUTCMonth() === dateOfBirth.getUTCMonth() && now.getUTCDate() < dateOfBirth.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age < 0 ? null : age;
}

export type PatientQuery = {
  q: string;
  allergiesOnly: boolean;
  page: number;
  pageSize: number;
};

/**
 * One page of the workspace's patients, newest-first by name. Always filtered by workspace, so a
 * clinic only ever sees its own patients.
 */
export async function listPatients(workspaceId: number, query: PatientQuery): Promise<PatientPage> {
  const text = query.q.trim();
  const where = {
    workspaceId,
    ...(text
      ? {
          OR: [
            { fullName: { contains: text, mode: "insensitive" as const } },
            { mrn: { contains: text, mode: "insensitive" as const } },
            { email: { contains: text, mode: "insensitive" as const } },
            { problems: { some: { name: { contains: text, mode: "insensitive" as const } } } },
          ],
        }
      : {}),
    ...(query.allergiesOnly ? { allergies: { some: {} } } : {}),
  };

  const [total, patients] = await Promise.all([
    db.patient.count({ where }),
    db.patient.findMany({
      where,
      orderBy: { fullName: "asc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        allergies: { select: { substance: true, severity: true }, orderBy: { recordedAt: "asc" } },
        problems: {
          where: { status: { in: ["ACTIVE", "CONTROLLED"] } },
          select: { name: true, status: true },
          orderBy: { name: "asc" },
        },
      },
    }),
  ]);

  const items: PatientRow[] = patients.map((p) => ({
    id: p.id,
    mrn: p.mrn,
    portalCode: p.portalCode,
    name: p.fullName,
    sex: SEX_LABEL[p.sex] ?? "",
    age: ageFrom(p.dateOfBirth),
    email: p.email,
    phone: p.phone,
    bloodGroup: p.bloodGroup,
    allergies: p.allergies.map((a) => ({ substance: a.substance, severity: a.severity })),
    problems: p.problems.map((c) => ({ name: c.name, status: c.status })),
  }));

  return { items, total, page: query.page, pageSize: query.pageSize };
}
