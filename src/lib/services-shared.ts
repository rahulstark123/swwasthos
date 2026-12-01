/**
 * Booking types ("services"): the shapes and rules shared by the server and the Booking types screen.
 */

export type VisitModeKey = "in-clinic" | "video" | "phone";
export type PaymentMode = "AT_CLINIC" | "ONLINE";
export type VideoProviderKey = "BUILT_IN" | "GOOGLE_MEET" | "ZOHO_MEETING";

/** A clinician who can provide a service: anyone in the team with a clinical profile. */
export type Provider = {
  id: string; // DoctorProfile id
  name: string;
  speciality: string;
  roleLabel: string;
  /** Which video services this person has connected in Settings > Integrations. */
  connected: { google: boolean; zoho: boolean };
};

export type ServiceRow = {
  id: string;
  name: string;
  description: string;
  durationMin: number;
  modes: VisitModeKey[];
  providerId: string;
  providerName: string;
  outletIds: string[];
  price: number;
  requiresApproval: boolean;
  active: boolean;
  paymentMode: PaymentMode;
  videoProvider: VideoProviderKey | null;
};

export type ServicesResponse = {
  canManage: boolean;
  providers: Provider[];
  outlets: { id: string; name: string; branch: string }[];
  services: ServiceRow[];
  /** Which video services the server is set up to connect to. */
  integrations: { google: boolean; zoho: boolean };
};

export type NewServiceInput = {
  name: string;
  description: string;
  providerId: string;
  durationMin: number;
  price: number;
  modes: VisitModeKey[];
  outletIds: string[];
  requiresApproval: boolean;
  paymentMode: PaymentMode;
  videoProvider: VideoProviderKey | null;
};

export const DURATIONS = [10, 15, 20, 30, 45, 60];
export const ALL_MODES: VisitModeKey[] = ["in-clinic", "video", "phone"];

export const VIDEO_PROVIDER_LABEL: Record<VideoProviderKey, string> = {
  BUILT_IN: "Swwasth video (built in)",
  GOOGLE_MEET: "Google Meet",
  ZOHO_MEETING: "Zoho Meeting",
};

export const PAYMENT_LABEL: Record<PaymentMode, string> = {
  ONLINE: "Pay online when booking",
  AT_CLINIC: "Pay at the clinic",
};

/** Providers grouped by speciality, for the grouped list in the form. Groups and names are sorted. */
export function groupProviders(providers: Provider[]): { group: string; providers: Provider[] }[] {
  const groups = new Map<string, Provider[]>();
  for (const p of providers) {
    const key = p.speciality.trim() || "Other clinicians";
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([group, list]) => ({ group, providers: list.sort((a, b) => a.name.localeCompare(b.name)) }));
}

/** The rules for a new service. Shared, so the form and the API agree. */
export function validateService(input: NewServiceInput, provider: Provider | undefined, outletIds: string[]): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  if (name.length < 2) errors.name = "Enter a name for this service.";
  else if (name.length > 80) errors.name = "Use 80 characters or fewer.";
  if (input.description.trim().length > 200) errors.description = "Use 200 characters or fewer.";
  if (!provider) errors.providerId = "Choose who provides this service.";
  if (!DURATIONS.includes(input.durationMin)) errors.durationMin = "Choose a duration.";
  if (!Number.isInteger(input.price) || input.price < 0 || input.price > 1_000_000) errors.price = "Enter a fee between 0 and 10,00,000.";
  if (input.modes.length === 0 || input.modes.some((m) => !ALL_MODES.includes(m))) errors.modes = "Choose at least one way to attend.";
  if (input.modes.includes("in-clinic") && input.outletIds.filter((id) => outletIds.includes(id)).length === 0) {
    errors.outletIds = "Choose at least one location for in-clinic visits.";
  }
  if (input.paymentMode === "ONLINE" && input.price === 0) errors.paymentMode = "A free service cannot be paid online.";
  if (input.modes.includes("video")) {
    if (!input.videoProvider) errors.videoProvider = "Choose which video service to use.";
    else if (input.videoProvider === "GOOGLE_MEET" && !provider?.connected.google) {
      errors.videoProvider = "Connect Google in Settings > Integrations first, or use Swwasth video.";
    } else if (input.videoProvider === "ZOHO_MEETING" && !provider?.connected.zoho) {
      errors.videoProvider = "Connect Zoho in Settings > Integrations first, or use Swwasth video.";
    }
  }
  return errors;
}
