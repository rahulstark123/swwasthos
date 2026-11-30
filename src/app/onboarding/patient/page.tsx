import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PatientOnboarding from "@/components/onboarding/patient-onboarding";
import { currentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { splitPhone } from "@/lib/phone";

export const metadata: Metadata = { title: "Set up your health record | Swwasth OS" };

/** Patient setup. Finished setups go straight to the portal. */
// Reads the signed-in user on every request, so it cannot be an instant (prerendered) navigation.
export const instant = false;

export default async function PatientSetupPage() {
  const user = await currentUser();
  if (!user) redirect("/login?as=patient");

  const [intake, profile] = await Promise.all([
    db.patientIntake.findUnique({ where: { profileId: user.id } }),
    db.profile.findUnique({ where: { id: user.id }, select: { fullName: true } }),
  ]);
  if (intake?.completedAt) redirect("/portal");

  return (
    <PatientOnboarding
      fullName={profile?.fullName ?? ""}
      initial={{
        dateOfBirth: intake?.dateOfBirth ? intake.dateOfBirth.toISOString().slice(0, 10) : "",
        sex: intake?.sex ?? "UNKNOWN",
        phoneCountry: splitPhone(intake?.phone).country,
        phone: splitPhone(intake?.phone).national,
        bloodGroup: intake?.bloodGroup ?? "",
        city: intake?.city ?? "",
        address: intake?.address ?? "",
        emergencyName: intake?.emergencyName ?? "",
        emergencyRelation: intake?.emergencyRelation ?? "",
        emergencyPhoneCountry: splitPhone(intake?.emergencyPhone).country,
        emergencyPhone: splitPhone(intake?.emergencyPhone).national,
        allergies: (intake?.allergies ?? []).join(", "),
        conditions: (intake?.conditions ?? []).join(", "),
        medications: intake?.medications ?? "",
        consentCare: intake?.consentCare ?? false,
        consentRecords: intake?.consentRecords ?? false,
        consentMarketing: intake?.consentMarketing ?? false,
      }}
    />
  );
}
