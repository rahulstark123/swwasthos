import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import PortalShell, { type PortalWho } from "@/components/portal/portal-shell";
import LinkRecord from "@/components/portal/link-record";
import { currentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { linkedRecordsFor, portalFor } from "@/lib/portal-data";

/**
 * The patient portal needs a signed-in patient whose health details are complete. Until the login is linked to
 * a clinic record, the patient sees the screen to enter their code. Once linked, they can link more doctors.
 */
export default async function PortalGate({ children }: { children: ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login?as=patient");

  const intake = await db.patientIntake.findUnique({ where: { profileId: user.id }, select: { completedAt: true } });
  if (!intake?.completedAt) redirect("/onboarding/patient");

  const [records, view] = await Promise.all([linkedRecordsFor(user.id), portalFor(user.id)]);
  if (!view) {
    const profile = await db.profile.findUnique({ where: { id: user.id }, select: { fullName: true } });
    const who: PortalWho = { name: profile?.fullName || user.email || "Patient", mrn: null, clinicName: null, bookingSlug: null };
    return (
      <PortalShell who={who} records={[]} activeId={null}>
        <LinkRecord />
      </PortalShell>
    );
  }

  const who: PortalWho = {
    name: view.patient.name,
    mrn: view.patient.mrn,
    clinicName: view.patient.clinicName,
    bookingSlug: view.patient.bookingSlug,
  };
  return (
    <PortalShell who={who} records={records} activeId={view.patient.id}>
      {children}
    </PortalShell>
  );
}
