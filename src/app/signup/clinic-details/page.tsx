import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ClinicDetailsForm from "@/components/auth/clinic-details-form";
import { currentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Clinic details | Swwasth OS" };

// Reads the signed-in user on every request.
export const instant = false;

/** For clinic accounts created with Google that have no clinic yet. */
export default async function ClinicDetailsPage() {
  const user = await currentUser();
  if (!user) redirect("/login");

  const membership = await db.membership.findFirst({ where: { profileId: user.id }, select: { id: true } });
  if (membership) redirect("/onboarding");

  return <ClinicDetailsForm />;
}
