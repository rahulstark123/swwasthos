import "server-only";
import { db } from "@/lib/db";

export type PlanUsage = {
  /** Patients registered or with a non-cancelled appointment in the last 12 months. */
  activePatients: number;
  activeLocations: number;
  activeStaff: number;
};

/** The clinic's usage against its plan limits. Counts only; nothing here changes data. */
export async function planUsage(workspaceId: number): Promise<PlanUsage> {
  const since = new Date();
  since.setFullYear(since.getFullYear() - 1);

  const [activePatients, activeLocations, activeStaff] = await Promise.all([
    db.patient.count({
      where: {
        workspaceId,
        OR: [
          { createdAt: { gte: since } },
          { appointments: { some: { startsAt: { gte: since }, status: { not: "CANCELLED" } } } },
        ],
      },
    }),
    db.outlet.count({ where: { workspaceId, archivedAt: null } }),
    db.membership.count({ where: { workspaceId, status: "ACTIVE" } }),
  ]);

  return { activePatients, activeLocations, activeStaff };
}
