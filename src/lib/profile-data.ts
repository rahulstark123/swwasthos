import "server-only";
import { db } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/workspace-types";
import { effectivePermissions } from "@/lib/permissions";
import { splitPhone } from "@/lib/phone";
import type { ProfileInput } from "@/lib/profile-form";
import { phoneToStoreProfile } from "@/lib/profile-form";
import { publicUrl } from "@/lib/storage";
import { DEFAULT_CURRENCY } from "@/lib/money";


export type ProfileView = {
  id: string;
  fullName: string;
  email: string; // read-only: the sign-in email
  phoneCountry: string;
  phone: string; // national part, for the form
  phoneE164: string | null;
  dateFormat: string;
  /** The clinic's currency, used for every amount. */
  currency: string;
  /** Only owners and administrators can change the clinic's currency. */
  canEditCurrency: boolean;
  role: string;
  roleLabel: string;
  isDoctor: boolean;
  doctor: {
    speciality: string;
    qualifications: string;
    registrationNumber: string;
    registeringBody: string;
    yearsExperience: string;
    verified: boolean;
  } | null;
  signature: { method: "DRAWN" | "UPLOADED"; image: string } | null;
  avatarUrl: string | null;
};

/** The signed-in person's profile, with their doctor details and signature when they have them. */
export async function getProfileView(profileId: string): Promise<ProfileView | null> {
  const profile = await db.profile.findUnique({ where: { id: profileId } });
  if (!profile) return null;

  const membership = await db.membership.findFirst({
    where: { profileId, status: "ACTIVE" },
    include: { doctor: true, workspace: { select: { currency: true, dateFormat: true } } },
  });
  const doctor = membership?.doctor ?? null;
  const phone = splitPhone(profile.phone);

  return {
    id: profile.id,
    fullName: profile.fullName,
    email: profile.email ?? "",
    phoneCountry: phone.country,
    phone: phone.national,
    phoneE164: profile.phone,
    // The date format belongs to the clinic, so it comes from the workspace.
    dateFormat: membership?.workspace.dateFormat ?? "DD/MM/YYYY",
    currency: membership?.workspace.currency ?? DEFAULT_CURRENCY,
    canEditCurrency: !!membership && effectivePermissions(membership.role, membership.permissions).includes("clinic"),
    avatarUrl: profile.avatarPath ? publicUrl(profile.avatarPath) : null,
    role: membership?.role ?? "",
    roleLabel: membership ? ROLE_LABELS[membership.role] ?? membership.role : "",
    isDoctor: !!doctor,
    doctor: doctor
      ? {
          speciality: doctor.speciality,
          qualifications: doctor.qualifications ?? "",
          registrationNumber: doctor.registrationNumber ?? "",
          registeringBody: doctor.registeringBody ?? "",
          yearsExperience: doctor.yearsExperience == null ? "" : String(doctor.yearsExperience),
          verified: !!doctor.registrationVerifiedAt,
        }
      : null,
    signature:
      doctor?.signatureImage && (doctor.signatureMethod === "DRAWN" || doctor.signatureMethod === "UPLOADED")
        ? { method: doctor.signatureMethod, image: doctor.signatureImage }
        : null,
  };
}

/**
 * Saves the profile. The email is never changed here: it is the sign-in address, and changing it needs
 * a confirmation step that is not built yet. Changing the registration details marks them as unverified
 * again, so the team checks them once more.
 */
export async function updateProfile(profileId: string, input: ProfileInput): Promise<void> {
  const phone = phoneToStoreProfile(input.phoneCountry, input.phone);
  const current = await db.membership.findFirst({
    where: { profileId, status: "ACTIVE" },
    include: { doctor: true },
  });

  await db.profile.update({
    where: { id: profileId },
    data: {
      fullName: input.fullName.trim(),
      phone,
    },
  });

  const doctor = current?.doctor;
  if (current && doctor) {
    const registrationChanged =
      (doctor.registrationNumber ?? "") !== input.registrationNumber.trim() ||
      (doctor.registeringBody ?? "") !== input.registeringBody.trim();
    await db.doctorProfile.update({
      where: { id: doctor.id },
      data: {
        speciality: input.speciality.trim(),
        qualifications: input.qualifications.trim(),
        registrationNumber: input.registrationNumber.trim(),
        registeringBody: input.registeringBody.trim(),
        yearsExperience: Number(input.yearsExperience.trim()),
        ...(registrationChanged ? { registrationVerifiedAt: null } : {}),
      },
    });
  }
}

/** Stores or replaces the doctor's signature. Only members with a doctor profile can have one. */
export async function setSignature(profileId: string, method: "DRAWN" | "UPLOADED", image: string): Promise<boolean> {
  const membership = await db.membership.findFirst({ where: { profileId, status: "ACTIVE" }, include: { doctor: true } });
  if (!membership?.doctor) return false;
  await db.doctorProfile.update({
    where: { id: membership.doctor.id },
    data: { signatureImage: image, signatureMethod: method },
  });
  return true;
}

export async function clearSignature(profileId: string): Promise<boolean> {
  const membership = await db.membership.findFirst({ where: { profileId, status: "ACTIVE" }, include: { doctor: true } });
  if (!membership?.doctor) return false;
  await db.doctorProfile.update({
    where: { id: membership.doctor.id },
    data: { signatureImage: null, signatureMethod: null },
  });
  return true;
}
