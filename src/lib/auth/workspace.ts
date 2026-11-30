import "server-only";
import { randomUUID } from "node:crypto";
import { Role } from "@/generated/prisma/client";
import { db } from "@/lib/db";

export type WorkspaceInput = {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  organisation: string;
  roleLabel: string;
};

/** Maps the role chosen on the sign-up form to a membership role. */
const roleFromLabel: Record<string, Role> = {
  "Clinic owner / lead doctor": Role.OWNER,
  Doctor: Role.DOCTOR,
  Receptionist: Role.RECEPTIONIST,
  "Clinic administrator": Role.ADMIN,
};

function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "clinic"
  );
}

/** Creates the profile row for a user if it is missing. Every account, clinic or patient, has one. */
export async function ensureProfile(userId: string, email: string, fullName: string): Promise<void> {
  await db.profile.upsert({
    where: { id: userId },
    update: {},
    create: { id: userId, email, fullName: fullName.trim() || email },
  });
}

/**
 * Creates the profile, the clinic, its first outlet and the owner's membership for a new user.
 * Does nothing if the user already belongs to a clinic, so it is safe to call on every sign-in.
 */
export async function ensureWorkspace(input: WorkspaceInput): Promise<void> {
  const existing = await db.membership.findFirst({ where: { profileId: input.userId }, select: { id: true } });
  if (existing) return;

  const role = roleFromLabel[input.roleLabel] ?? Role.OWNER;
  const fullName = `${input.firstName} ${input.lastName}`.trim() || input.email;

  await db.$transaction(async (tx) => {
    await tx.profile.upsert({
      where: { id: input.userId },
      update: {},
      create: { id: input.userId, email: input.email, fullName },
    });

    const workspace = await tx.workspace.create({
      data: {
        name: input.organisation,
        contactEmail: input.email,
        // Public booking link slug, e.g. "sanjeevani-clinic-3f9a1c". Unique, so a random suffix is added.
        bookingSlug: `${slugify(input.organisation)}-${randomUUID().slice(0, 6)}`,
      },
    });

    const outlet = await tx.outlet.create({
      data: {
        workspaceId: workspace.id,
        name: input.organisation,
        branch: "Main branch",
        address: "",
        openDays: [1, 2, 3, 4, 5, 6],
      },
    });

    await tx.membership.create({
      data: {
        workspaceId: workspace.id,
        profileId: input.userId,
        role,
        status: "ACTIVE",
        outlets: { create: { outletId: outlet.id, workspaceId: workspace.id } },
      },
    });
  });
}
