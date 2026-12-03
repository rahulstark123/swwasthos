import "server-only";
import { db } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/workspace-types";
import { integrationConfigured } from "@/lib/integrations";
import { razorpayStatus } from "@/lib/razorpay-account";
import { savedUpi } from "@/lib/payment-settings";
import { validateService, type NewServiceInput, type PaymentMode, type Provider, type ServiceRow, type ServicesResponse, type VideoProviderKey, type VisitModeKey } from "@/lib/services-shared";

const MODE_OUT: Record<string, VisitModeKey> = { IN_CLINIC: "in-clinic", VIDEO: "video", PHONE: "phone" };
const MODE_IN: Record<VisitModeKey, "IN_CLINIC" | "VIDEO" | "PHONE"> = { "in-clinic": "IN_CLINIC", video: "VIDEO", phone: "PHONE" };
const UUID_LIKE = /^[0-9a-f-]{36}$/i;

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
  const [providers, outlets, types, razorpay, upi] = await Promise.all([
    providersFor(workspaceId),
    db.outlet.findMany({ where: { workspaceId, archivedAt: null }, orderBy: { createdAt: "asc" }, select: { id: true, name: true, branch: true } }),
    db.bookingType.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "asc" },
      include: { outlets: { select: { outletId: true } } },
    }),
    razorpayStatus(workspaceId),
    savedUpi(workspaceId),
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
    acceptsRazorpay: t.acceptsRazorpay,
    acceptsUpi: t.acceptsUpi,
    upiId: t.upiId,
    hasUpiQr: Boolean(t.upiQr),
  }));
  return {
    canManage,
    providers,
    outlets,
    services,
    integrations: { google: integrationConfigured("GOOGLE"), zoho: integrationConfigured("ZOHO") },
    payments: { razorpayConnected: razorpay.connected, savedUpiId: upi.upiId, savedUpiQr: upi.upiQr },
  };
}

type Failure = { ok: false; status: 400 | 404 | 409; error: string; fieldErrors?: Record<string, string> };
type Result = { ok: true; id: string } | Failure;

type ServiceFields = {
  name: string;
  description: string | null;
  doctorId: string;
  durationMin: number;
  modes: ("IN_CLINIC" | "VIDEO" | "PHONE")[];
  price: number;
  requiresApproval: boolean;
  paymentMode: PaymentMode;
  videoProvider: VideoProviderKey | null;
  acceptsRazorpay: boolean;
  acceptsUpi: boolean;
  upiId: string | null;
  /** undefined leaves the saved QR code as it is. */
  upiQr?: string | null;
};

/**
 * Checks a service's details against the clinic's clinicians, locations and payment setup. Shared by create and
 * edit. `existingQr` says whether the service already has a QR code saved.
 */
async function checkService(
  workspaceId: number,
  input: NewServiceInput,
  existingQr: boolean,
): Promise<Failure | { fields: ServiceFields; outletIds: string[] }> {
  const [providers, outlets, razorpay] = await Promise.all([
    providersFor(workspaceId),
    db.outlet.findMany({ where: { workspaceId, archivedAt: null }, select: { id: true } }),
    razorpayStatus(workspaceId),
  ]);
  const provider = providers.find((p) => p.id === input.providerId);
  const outletIds = outlets.map((o) => o.id);
  const fieldErrors = validateService(input, provider, outletIds, { razorpayConnected: razorpay.connected, existingQr });
  if (Object.keys(fieldErrors).length > 0) return { ok: false, status: 400, error: "Some details need fixing.", fieldErrors };

  const online = input.paymentMode === "ONLINE";
  const upi = online && input.acceptsUpi;
  return {
    fields: {
      name: input.name.trim(),
      description: input.description.trim() || null,
      doctorId: input.providerId,
      durationMin: input.durationMin,
      modes: input.modes.map((m) => MODE_IN[m]),
      price: input.price,
      requiresApproval: input.requiresApproval,
      paymentMode: input.paymentMode,
      videoProvider: input.modes.includes("video") ? input.videoProvider : null,
      acceptsRazorpay: online && input.acceptsRazorpay,
      acceptsUpi: upi,
      upiId: upi ? input.upiId.trim() || null : null,
      upiQr: upi ? input.upiQr : null,
    },
    outletIds: input.modes.includes("in-clinic") ? input.outletIds.filter((id) => outletIds.includes(id)) : [],
  };
}

export async function createService(workspaceId: number, input: NewServiceInput): Promise<Result> {
  const checked = await checkService(workspaceId, input, false);
  if (!("fields" in checked)) return checked;
  const created = await db.bookingType.create({
    data: {
      workspaceId,
      ...checked.fields,
      upiQr: checked.fields.upiQr ?? null,
      outlets: { create: checked.outletIds.map((outletId) => ({ workspaceId, outletId })) },
    },
    select: { id: true },
  });
  return { ok: true, id: created.id };
}

/** Replaces a service's details. Its bookings keep pointing at it. */
export async function updateService(workspaceId: number, id: string, input: NewServiceInput): Promise<Result> {
  if (!UUID_LIKE.test(id)) return { ok: false, status: 404, error: "That service could not be found." };
  const existing = await db.bookingType.findFirst({ where: { id, workspaceId }, select: { id: true, upiQr: true } });
  if (!existing) return { ok: false, status: 404, error: "That service could not be found." };

  const checked = await checkService(workspaceId, input, Boolean(existing.upiQr));
  if (!("fields" in checked)) return checked;
  await db.$transaction([
    db.bookingType.update({ where: { id }, data: checked.fields }),
    db.bookingTypeOutlet.deleteMany({ where: { bookingTypeId: id } }),
    db.bookingTypeOutlet.createMany({ data: checked.outletIds.map((outletId) => ({ workspaceId, bookingTypeId: id, outletId })) }),
  ]);
  return { ok: true, id };
}

/**
 * Deletes a service that has never been booked. A service with bookings is kept, so the history still shows
 * what was booked; the clinic can turn it off instead.
 */
export async function deleteService(workspaceId: number, id: string): Promise<{ ok: true } | Failure> {
  if (!UUID_LIKE.test(id)) return { ok: false, status: 404, error: "That service could not be found." };
  const existing = await db.bookingType.findFirst({ where: { id, workspaceId }, select: { _count: { select: { appointments: true } } } });
  if (!existing) return { ok: false, status: 404, error: "That service could not be found." };
  const bookings = existing._count.appointments;
  if (bookings > 0) {
    return {
      ok: false,
      status: 409,
      error: `${bookings === 1 ? "One booking uses" : `${bookings} bookings use`} this service, so it cannot be deleted. Turn it off to hide it from the booking page. Its bookings keep their history.`,
    };
  }
  await db.bookingType.deleteMany({ where: { id, workspaceId } });
  return { ok: true };
}

export async function setServiceActive(workspaceId: number, id: string, active: boolean): Promise<boolean> {
  if (!UUID_LIKE.test(id)) return false;
  const { count } = await db.bookingType.updateMany({ where: { id, workspaceId }, data: { active } });
  return count > 0;
}
