"use server";

import { redirect } from "next/navigation";
import type { FacilityType, Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth/session";
import { ensureProfile } from "@/lib/auth/workspace";
import { forgetWorkspaceZone } from "@/lib/queue-data";
import { toE164, countryName } from "@/lib/phone";
import { formatAddress } from "@/lib/address";
import { openDaysOf, summarizeHours } from "@/lib/opening-hours";
import {
  OTHER_DEPARTMENT,
  OTHER_SPECIALITY,
  clinicStepsFor,
  validateClinicStep,
  validatePatientIntake,
  toList,
  type ClinicOnboardingInput,
  type Errors,
  type PatientIntakeInput,
} from "./validation";

export type OnboardingResult = { errors?: Errors; error?: string } | undefined;

/** Saves the clinic setup: clinic, first location, and the doctor or staff details for this member. */
export async function completeClinicOnboarding(input: ClinicOnboardingInput): Promise<OnboardingResult> {
  const user = await currentUser();
  if (!user) return { error: "Your session has ended. Sign in again." };

  const membership = await db.membership.findFirst({
    where: { profileId: user.id },
    include: { outlets: { take: 1 } },
  });
  if (!membership) return { error: "No clinic is linked to this account." };
  if (membership.onboardedAt) redirect("/dashboard");

  const steps = clinicStepsFor(membership.role);
  const errors: Errors = Object.assign({}, ...steps.map((s) => validateClinicStep(s, input)));
  if (Object.keys(errors).length > 0) return { errors };

  const outletLink = membership.outlets[0];
  if (!outletLink) return { error: "Your clinic has no location yet. Contact support." };

  const isDoctor = membership.role === "OWNER" || membership.role === "DOCTOR";
  // "Other" choices save the text the person typed, so the value reads correctly everywhere.
  const speciality = input.speciality === OTHER_SPECIALITY ? input.specialityOther.trim() : input.speciality;
  const department = input.department === OTHER_DEPARTMENT ? input.departmentOther.trim() : input.department;
  const now = new Date();
  const outletParts = {
    line1: input.outletLine1.trim(),
    line2: input.outletLine2.trim(),
    city: input.outletCity.trim(),
    region: input.outletRegion.trim(),
    postalCode: input.outletPostalCode.trim(),
  };

  await db.$transaction(async (tx) => {
    await tx.workspace.update({
      where: { id: membership.workspaceId },
      data: {
        name: input.clinicName.trim(),
        facilityType: input.facilityType as FacilityType,
        contactPhone: toE164(input.clinicPhoneCountry, input.clinicPhone) ?? "",
        address: input.clinicAddress.trim(),
        timeZone: input.timeZone,
      },
    });

    await tx.outlet.update({
      where: { id: outletLink.outletId },
      data: {
        name: input.outletName.trim(),
        address: formatAddress(countryName(input.outletCountry), outletParts),
        addressLine1: outletParts.line1 || null,
        addressLine2: outletParts.line2 || null,
        city: outletParts.city || null,
        region: outletParts.region || null,
        postalCode: outletParts.postalCode || null,
        countryCode: input.outletCountry,
        latitude: input.outletLatitude.trim() ? Number(input.outletLatitude) : null,
        longitude: input.outletLongitude.trim() ? Number(input.outletLongitude) : null,
        openDays: openDaysOf(input.openingHours),
        hoursLabel: summarizeHours(input.openingHours),
        openingHours: input.openingHours as unknown as Prisma.InputJsonValue,
      },
    });

    if (isDoctor) {
      const doctor = {
        speciality: speciality,
        qualifications: input.qualifications.trim(),
        registrationNumber: input.registrationNumber.trim(),
        registeringBody: input.registeringBody.trim(),
        yearsExperience: Number(input.yearsExperience.trim()),
      };
      // Registration is checked by the Rasim Labs team later. verifiedAt stays empty until then.
      await tx.doctorProfile.upsert({
        where: { membershipId: membership.id },
        create: { membershipId: membership.id, workspaceId: membership.workspaceId, ...doctor },
        update: doctor,
      });
    } else {
      await tx.membership.update({ where: { id: membership.id }, data: { department: department } });
    }

    await tx.membership.update({ where: { id: membership.id }, data: { onboardedAt: now } });
  });
  // The time zone may have changed: drop the cached copy so the queue and dashboard use the new one.
  forgetWorkspaceZone(membership.workspaceId);

  redirect("/dashboard");
}

/** Saves a patient's own health and contact details, and marks their setup as complete. */
export async function completePatientIntake(input: PatientIntakeInput): Promise<OnboardingResult> {
  const user = await currentUser();
  if (!user) return { error: "Your session has ended. Sign in again." };

  const errors = validatePatientIntake(input);
  if (Object.keys(errors).length > 0) return { errors };

  const meta = user.user_metadata ?? {};
  const fullName = `${String(meta.first_name ?? "")} ${String(meta.last_name ?? "")}`.trim();
  await ensureProfile(user.id, user.email ?? "", fullName);

  const data = {
    dateOfBirth: new Date(`${input.dateOfBirth}T00:00:00Z`),
    sex: input.sex as "FEMALE" | "MALE" | "OTHER" | "UNKNOWN",
    phone: toE164(input.phoneCountry, input.phone) ?? "",
    bloodGroup: input.bloodGroup || null,
    city: input.city.trim(),
    address: input.address.trim(),
    emergencyName: input.emergencyName.trim(),
    emergencyRelation: input.emergencyRelation.trim(),
    emergencyPhone: toE164(input.emergencyPhoneCountry, input.emergencyPhone) ?? "",
    allergies: toList(input.allergies),
    conditions: toList(input.conditions),
    medications: input.medications.trim() || null,
    consentCare: input.consentCare,
    consentRecords: input.consentRecords,
    consentMarketing: input.consentMarketing,
    consentVersion: "2026-11",
    completedAt: new Date(),
  };

  await db.patientIntake.upsert({
    where: { profileId: user.id },
    create: { profileId: user.id, ...data },
    update: data,
  });

  redirect("/portal");
}
