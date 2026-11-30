import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ClinicOnboarding from "@/components/onboarding/clinic-onboarding";
import { currentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { splitPhone } from "@/lib/phone";
import {
  DEPARTMENTS,
  OTHER_DEPARTMENT,
  OTHER_SPECIALITY,
  SPECIALITIES,
  currentSpeciality,
  splitChoice,
} from "@/lib/onboarding/validation";
import { defaultHours, type OpeningHours } from "@/lib/opening-hours";

/** Saved timetable, or Mon–Sat 09:00–18:00 for locations saved before timetables existed. */
function savedHours(outlet: { openingHours: unknown; openDays: number[] } | undefined): OpeningHours {
  const raw = outlet?.openingHours;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) return raw as OpeningHours;
  return defaultHours(outlet?.openDays ?? [1, 2, 3, 4, 5, 6]);
}

export const metadata: Metadata = { title: "Set up your clinic | Swwasth OS" };

/** Clinic team setup. Only people with a clinic membership who have not finished setup get this page. */
// Reads the signed-in user on every request, so it cannot be an instant (prerendered) navigation.
export const instant = false;

export default async function ClinicSetupPage() {
  const user = await currentUser();
  if (!user) redirect("/login");

  const membership = await db.membership.findFirst({
    where: { profileId: user.id },
    include: {
      workspace: true,
      outlets: { take: 1, include: { outlet: true } },
      doctor: true,
    },
  });

  if (!membership) {
    // Patients have no clinic membership. Send them to their own setup, or to the portal if it is done.
    const intake = await db.patientIntake.findUnique({ where: { profileId: user.id }, select: { completedAt: true } });
    redirect(intake?.completedAt ? "/portal" : "/onboarding/patient");
  }
  if (membership.onboardedAt) redirect("/dashboard");

  const org = membership.workspace;
  const outlet = membership.outlets[0]?.outlet;
  const doctor = membership.doctor;
  const clinicPhone = splitPhone(org.contactPhone);
  const speciality = splitChoice(currentSpeciality(doctor?.speciality), SPECIALITIES, OTHER_SPECIALITY);
  const department = splitChoice(membership.department, DEPARTMENTS, OTHER_DEPARTMENT);

  return (
    <ClinicOnboarding
      role={membership.role}
      initial={{
        clinicName: org.name,
        facilityType: org.facilityType ?? "",
        clinicPhoneCountry: clinicPhone.country,
        clinicPhone: clinicPhone.national,
        clinicAddress: org.address ?? "",
        timeZone: org.timeZone,
        outletName: outlet?.name ?? "",
        outletCountry: outlet?.countryCode ?? clinicPhone.country,
        // Older locations only have the one-line address, so it goes into the first line.
        outletLine1: outlet?.addressLine1 ?? outlet?.address ?? "",
        outletLine2: outlet?.addressLine2 ?? "",
        outletCity: outlet?.city ?? "",
        outletRegion: outlet?.region ?? "",
        outletPostalCode: outlet?.postalCode ?? "",
        outletLatitude: outlet?.latitude != null ? String(outlet.latitude) : "",
        outletLongitude: outlet?.longitude != null ? String(outlet.longitude) : "",
        openingHours: savedHours(outlet),
        speciality: speciality.choice,
        specialityOther: speciality.otherText,
        qualifications: doctor?.qualifications ?? "",
        registrationNumber: doctor?.registrationNumber ?? "",
        registeringBody: doctor?.registeringBody ?? "",
        yearsExperience: doctor ? String(doctor.yearsExperience ?? "") : "",
        department: department.choice,
        departmentOther: department.otherText,
      }}
    />
  );
}
