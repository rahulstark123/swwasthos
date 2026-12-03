/**
 * Booking types ("services"): the shapes and rules shared by the server and the Booking types screen.
 */

export type VisitModeKey = "in-clinic" | "video" | "phone";
export type PaymentMode = "AT_CLINIC" | "ONLINE";
export type VideoProviderKey = "BUILT_IN" | "GOOGLE_MEET" | "ZOHO_MEETING";

/** A UPI ID such as yourname@okbank: letters, digits and . _ - before one @, then the bank handle. */
export const UPI_ID = /^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9]{1,63}$/;

/** A clinician who can provide a service: anyone in the team with a clinical profile. */
export type Provider = {
  id: string; // DoctorProfile id
  name: string;
  speciality: string;
  roleLabel: string;
  /** Which video services this person has connected in Settings > Integrations & Payments. */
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
  acceptsRazorpay: boolean;
  acceptsUpi: boolean;
  upiId: string | null;
  /** The QR image itself is not listed for every service; this says whether one is saved. */
  hasUpiQr: boolean;
};

/** How the clinic can take online payment: its Razorpay connection, and the UPI details saved in Settings. */
export type PaymentSetup = {
  razorpayConnected: boolean;
  savedUpiId: string | null;
  savedUpiQr: string | null;
};

export type ServicesResponse = {
  canManage: boolean;
  providers: Provider[];
  outlets: { id: string; name: string; branch: string }[];
  services: ServiceRow[];
  /** Which video services the server is set up to connect to. */
  integrations: { google: boolean; zoho: boolean };
  payments: PaymentSetup;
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
  acceptsRazorpay: boolean;
  acceptsUpi: boolean;
  upiId: string;
  /** undefined keeps the saved QR code, null removes it, a data URL replaces it. */
  upiQr?: string | null;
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

/**
 * The rules for a new service. Shared, so the form and the API agree. `payments.existingQr` says whether this
 * service already has a QR code saved, which counts when the form does not upload a new one.
 */
export function validateService(
  input: NewServiceInput,
  provider: Provider | undefined,
  outletIds: string[],
  payments: { razorpayConnected: boolean; existingQr: boolean },
): Record<string, string> {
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
  if (input.paymentMode === "ONLINE") {
    if (input.price === 0) errors.paymentMode = "A free service cannot be paid online.";
    else if (!input.acceptsRazorpay && !input.acceptsUpi) errors.paymentMode = "Choose how patients pay: Razorpay, UPI, or both.";
    if (input.acceptsRazorpay && !payments.razorpayConnected) {
      errors.acceptsRazorpay = "Link your Razorpay account in Settings, Integrations & Payments first.";
    }
    if (input.acceptsUpi) {
      const upiId = input.upiId.trim();
      const hasQr = input.upiQr === undefined ? payments.existingQr : input.upiQr !== null && input.upiQr !== "";
      if (upiId && !UPI_ID.test(upiId)) errors.upiId = "Enter a UPI ID like yourname@okbank.";
      else if (!upiId && !hasQr) errors.upiId = "Enter a UPI ID, or upload a QR code.";
    }
  }
  if (input.modes.includes("video")) {
    if (!input.videoProvider) errors.videoProvider = "Choose which video service to use.";
    else if (input.videoProvider === "GOOGLE_MEET" && !provider?.connected.google) {
      errors.videoProvider = "Connect Google in Settings > Integrations & Payments first, or use Swwasth video.";
    } else if (input.videoProvider === "ZOHO_MEETING" && !provider?.connected.zoho) {
      errors.videoProvider = "Connect Zoho in Settings > Integrations & Payments first, or use Swwasth video.";
    }
  }
  return errors;
}

/** Reads a service from a request body. Anything of the wrong type becomes an empty value, which validation then rejects. */
export function readServiceInput(body: Record<string, unknown>): NewServiceInput {
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const video = text(body.videoProvider);
  return {
    name: text(body.name),
    description: text(body.description),
    providerId: text(body.providerId),
    durationMin: Number(body.durationMin),
    price: Number(body.price),
    modes: list(body.modes) as VisitModeKey[],
    outletIds: list(body.outletIds),
    requiresApproval: body.requiresApproval === true,
    paymentMode: body.paymentMode === "ONLINE" ? "ONLINE" : "AT_CLINIC",
    videoProvider: video === "BUILT_IN" || video === "GOOGLE_MEET" || video === "ZOHO_MEETING" ? (video as VideoProviderKey) : null,
    acceptsRazorpay: body.acceptsRazorpay === true,
    acceptsUpi: body.acceptsUpi === true,
    upiId: text(body.upiId).trim(),
    // The route replaces the raw image with the compressed one, or leaves it out when none was sent.
    upiQr: body.upiQr === null ? null : typeof body.upiQr === "string" ? body.upiQr : undefined,
  };
}
