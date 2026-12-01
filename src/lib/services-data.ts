import "server-only";
import { db } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/workspace-types";
import { integrationConfigured } from "@/lib/integrations";
import { validateService, type NewServiceInput, type Provider, type ServiceRow, type ServicesResponse, type VisitModeKey } from "@/lib/services-shared";

const MODE_OUT: Record<string, VisitModeKey> = { IN_CLINIC: "in-clinic", VIDEO: "video", PHONE: "phone" };
const MODE_IN: Record<VisitModeKey, "IN_CLINIC" | "VIDEO" | "PHONE"> = { "in-clinic": "IN_CLINIC", video: "VIDEO", phone: "PHONE" };

/** Clinicians who can provide services, with the video accounts each one has connected. */
async function providersFor(workspaceId: number): Promise<Provider[]> {
  const [doctors, connections] = await Promise.all([
    db.doctorProfile.findMany({
      where: { workspaceId, membership: { status: "ACTIVE" } },
      select: { id: true, speciality: true, membership: { select: { role: true, profileId: true, profile: { select: { fullName: true } } } } },
    }),
    db.integrationConnection.findMany({ where: { workspaceId }, select: { profileId: true, provider: true } }),
  ]);
  return doctors.map((d) => ({
    id: d.id,
    name: d.membership.profile.fullName,
    speciality: d.speciality,
    roleLabel: ROLE_LABELS[d.membership.role] ?? d.membership.role,
    connected: {
      google: connections.some((c) => c.profileId === d.membership.profileId && c.provider === "GOOGLE"),
      zoho: connections.some((c) => c.profileId === d.membership.profileId && c.provider === "ZOHO"),
    },
  }));
}

export async function listServices(workspaceId: number, canManage: boolean): Promise<ServicesResponse> {
  const [providers, outlets, types] = await Promise.all([
    providersFor(workspaceId),
    db.outlet.findMany({ where: { workspaceId, archivedAt: null }, orderBy: { createdAt: "asc" }, select: { id: true, name: true, branch: true } }),
    db.bookingType.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "asc" },
      include: { outlets: { select: { outletId: true } } },
    }),
  ]);
  const nameOf = new Map(providers.map((p) => [p.id, p.name]));
  const services: ServiceRow[] = types.map((t) => ({
    id: t.id,
    name: t.name,
    description: t.description ?? "",
    durationMin: t.durationMin,
    modes: t.modes.map((m) => MODE_OUT[m]),
    providerId: t.doctorId,
    providerName: nameOf.get(t.doctorId) ?? "Former team member",
    outletIds: t.outlets.map((o) => o.outletId),
    price: Number(t.price),
    requiresApproval: t.requiresApproval,
    active: t.active,
    paymentMode: t.paymentMode,
    videoProvider: t.videoProvider,
  }));
  return { canManage, providers, outlets, services, integrations: { google: integrationConfigured("GOOGLE"), zoho: integrationConfigured("ZOHO") } };
}

type Result = { ok: true; id: string } | { ok: false; status: 400 | 404; error: string; fieldErrors?: Record<string, string> };

export async function createService(workspaceId: number, input: NewServiceInput): Promise<Result> {
  const [providers, outlets] = await Promise.all([
    providersFor(workspaceId),
    db.outlet.findMany({ where: { workspaceId, archivedAt: null }, select: { id: true } }),
  ]);
  const provider = providers.find((p) => p.id === input.providerId);
  const outletIds = outlets.map((o) => o.id);
  const fieldErrors = validateService(input, provider, outletIds);
  if (Object.keys(fieldErrors).length > 0) return { ok: false, status: 400, error: "Some details need fixing.", fieldErrors };

  const chosenOutlets = input.modes.includes("in-clinic") ? input.outletIds.filter((id) => outletIds.includes(id)) : [];
  const created = await db.bookingType.create({
    data: {
      workspaceId,
      doctorId: input.providerId,
      name: input.name.trim(),
      description: input.description.trim() || null,
      durationMin: input.durationMin,
      modes: input.modes.map((m) => MODE_IN[m]),
      price: input.price,
      requiresApproval: input.requiresApproval,
      paymentMode: input.paymentMode,
      videoProvider: input.modes.includes("video") ? input.videoProvider : null,
      outlets: { create: chosenOutlets.map((outletId) => ({ workspaceId, outletId })) },
    },
    select: { id: true },
  });
  return { ok: true, id: created.id };
}

export async function setServiceActive(workspaceId: number, id: string, active: boolean): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return false;
  const { count } = await db.bookingType.updateMany({ where: { id, workspaceId }, data: { active } });
  return count > 0;
}
