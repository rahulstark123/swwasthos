"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import QRCode from "qrcode";
import { Badge, Icon } from "../ui";
import { Skeleton } from "../skeleton";
import { ConfirmDialog } from "../confirm-dialog";
import { useCurrentOutlet } from "../outlet-switcher";
import { ModeBadge, modeMeta } from "@/components/booking/booking-ui";
import PaymentMethodsField from "./payment-methods-field";
import { currencySymbol, formatMoney } from "@/lib/money";
import { useCurrency } from "../workspace-context";
import { useBookingSlug } from "../workspace-context";
import { useApi } from "@/lib/use-api";
import { useToast } from "@/components/toast";
import {
  ALL_MODES,
  DURATIONS,
  PAYMENT_LABEL,
  VIDEO_PROVIDER_LABEL,
  groupProviders,
  validateService,
  type NewServiceInput,
  type PaymentMode,
  type Provider,
  type ServiceRow,
  type ServicesResponse,
  type VideoProviderKey,
  type VisitModeKey,
} from "@/lib/services-shared";

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
const label = "flex flex-col gap-1 font-label text-label-lg text-on-surface";

/** The full public link to the clinic's booking page, optionally with a query such as "?type=…". */
export const bookingLink = (slug: string, params = "") => {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/book/${slug}${params}`;
};

/** The best video service for a provider: their own connected account first, else the built-in one. */
const defaultVideo = (p: Provider | undefined): VideoProviderKey => (p?.connected.google ? "GOOGLE_MEET" : p?.connected.zoho ? "ZOHO_MEETING" : "BUILT_IN");

/** A saved service as the starting values of the form. */
function serviceToInput(s: ServiceRow): NewServiceInput {
  return {
    name: s.name,
    description: s.description,
    providerId: s.providerId,
    durationMin: s.durationMin,
    price: s.price,
    modes: s.modes,
    outletIds: s.outletIds,
    requiresApproval: s.requiresApproval,
    paymentMode: s.paymentMode,
    videoProvider: s.videoProvider,
    acceptsRazorpay: s.acceptsRazorpay,
    acceptsUpi: s.acceptsUpi,
    upiId: s.upiId ?? "",
  };
}

/** Creates a booking type, or edits one when `existing` is given. */
function NewServiceDialog({ data, outletId, existing, onClose, onSaved }: { data: ServicesResponse; outletId: string; existing?: ServiceRow; onClose: () => void; onSaved: () => void }) {
  const currency = useCurrency();
  const groups = groupProviders(data.providers);
  const firstProvider = groups[0]?.providers[0];
  const [form, setForm] = useState<NewServiceInput>(() =>
    existing
      ? serviceToInput(existing)
      : {
          name: "",
          description: "",
          providerId: firstProvider?.id ?? "",
          durationMin: 15,
          price: 500,
          modes: ["in-clinic"],
          outletIds: data.outlets.some((o) => o.id === outletId) ? [outletId] : data.outlets.slice(0, 1).map((o) => o.id),
          requiresApproval: false,
          paymentMode: "AT_CLINIC",
          videoProvider: null,
          acceptsRazorpay: false,
          acceptsUpi: false,
          // Starts from the UPI details saved in Settings; the person can change them for this service.
          upiId: data.payments.savedUpiId ?? "",
          upiQr: data.payments.savedUpiQr ?? undefined,
        },
  );
  const toast = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const provider = data.providers.find((p) => p.id === form.providerId);
  const update = (patch: Partial<NewServiceInput>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors({});
  };

  const chooseProvider = (id: string) => {
    const next = data.providers.find((p) => p.id === id);
    // Keep the chosen video service only if the new provider can use it.
    const keep =
      form.videoProvider === "BUILT_IN" ||
      (form.videoProvider === "GOOGLE_MEET" && next?.connected.google) ||
      (form.videoProvider === "ZOHO_MEETING" && next?.connected.zoho);
    update({ providerId: id, videoProvider: form.modes.includes("video") ? (keep ? form.videoProvider : defaultVideo(next)) : null });
  };

  const toggleMode = (m: VisitModeKey) => {
    const modes = form.modes.includes(m) ? form.modes.filter((x) => x !== m) : [...form.modes, m];
    update({ modes, videoProvider: modes.includes("video") ? (form.videoProvider ?? defaultVideo(provider)) : null });
  };

  const toggleOutlet = (id: string) => update({ outletIds: form.outletIds.includes(id) ? form.outletIds.filter((x) => x !== id) : [...form.outletIds, id] });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateService(form, provider, data.outlets.map((o) => o.id), {
      razorpayConnected: data.payments.razorpayConnected,
      existingQr: Boolean(existing?.hasUpiQr),
    });
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      const res = await fetch(existing ? `/api/booking-types/${existing.id}` : "/api/booking-types", {
        method: existing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (res.ok) {
        onSaved();
        return;
      }
      if (body?.fieldErrors) setErrors(body.fieldErrors);
      toast.error(body?.error ?? "Could not create this service. Try again.");
    } catch {
      toast.error("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const err = (key: string) => (errors[key] ? <span className="font-body text-body-sm font-normal text-error">{errors[key]}</span> : null);

  const videoOption = (key: VideoProviderKey) => {
    const connected = key === "BUILT_IN" || (key === "GOOGLE_MEET" ? provider?.connected.google : provider?.connected.zoho);
    const selected = form.videoProvider === key;
    const hint =
      key === "BUILT_IN"
        ? "Swwasth creates the video link. Nothing to set up."
        : connected
          ? `Uses ${provider?.name ?? "the provider"}'s own account.`
          : `Not connected for ${provider?.name ?? "this provider"}.`;
    return (
      <button
        key={key}
        type="button"
        role="radio"
        aria-checked={selected}
        disabled={!connected}
        onClick={() => update({ videoProvider: key })}
        className={`flex flex-col items-start gap-0.5 rounded-md border p-gutter-sm text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
          selected ? "border-primary bg-soft-mint" : "border-outline-variant hover:border-outline"
        }`}
      >
        <span className="font-label text-label-lg text-on-surface">{VIDEO_PROVIDER_LABEL[key]}</span>
        <span className="font-body text-body-sm text-on-surface-variant">{hint}</span>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 sm:items-center sm:p-gutter-md">
      <div role="dialog" aria-modal="true" aria-labelledby="nt-title" className="saas-shadow max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-xl border border-outline-variant bg-surface p-gutter-xl sm:rounded-xl">
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 id="nt-title" className="font-headline text-headline-md text-on-surface">{existing ? "Edit booking type" : "New booking type"}</h2>
            <p className="mt-1 font-body text-body-sm text-on-surface-variant">A service patients can book online, like a consultation or follow-up.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex h-9 w-9 items-center justify-center rounded-sm bg-surface-container-low text-on-surface hover:bg-surface-container">
            <Icon name="close" className="text-title-md" />
          </button>
        </div>
        <form onSubmit={submit} noValidate className="mt-gutter-lg flex flex-col gap-gutter-md">
          <label className={label}>
            Name
            <input value={form.name} onChange={(e) => update({ name: e.target.value })} placeholder="e.g. Diabetes review" className={input} />
            {err("name")}
          </label>
          <label className={label}>
            Short description for patients
            <input value={form.description} onChange={(e) => update({ description: e.target.value })} placeholder="e.g. Sugar levels, medicines and diet" className={input} />
            {err("description")}
          </label>

          <label className={label}>
            Provided by
            <select value={form.providerId} onChange={(e) => chooseProvider(e.target.value)} className={input}>
              {groups.map((g) => (
                <optgroup key={g.group} label={g.group}>
                  {g.providers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.roleLabel}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <span className="font-body text-body-sm font-normal text-on-surface-variant">Your clinicians, grouped by speciality.</span>
            {err("providerId")}
          </label>

          <div className="grid grid-cols-2 gap-gutter-md">
            <label className={label}>
              Duration
              <select value={form.durationMin} onChange={(e) => update({ durationMin: Number(e.target.value) })} className={input}>
                {DURATIONS.map((m) => (
                  <option key={m} value={m}>
                    {m} minutes
                  </option>
                ))}
              </select>
            </label>
            <label className={label}>
              Fee ({currencySymbol(currency)})
              <input type="number" min={0} step={50} value={form.price} onChange={(e) => update({ price: Number(e.target.value) })} className={input} />
              {err("price")}
            </label>
          </div>

          <fieldset className="flex flex-col gap-1">
            <legend className="font-label text-label-lg text-on-surface">How patients pay</legend>
            <div role="radiogroup" className="mt-1 inline-flex w-fit rounded-full border border-outline-variant bg-surface-container-low p-1">
              {(["AT_CLINIC", "ONLINE"] as PaymentMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={form.paymentMode === mode}
                  onClick={() => update({ paymentMode: mode })}
                  className={`whitespace-nowrap rounded-full px-gutter-md py-1.5 font-label text-label-lg ${form.paymentMode === mode ? "bg-primary text-on-primary" : "text-on-surface-variant hover:text-on-surface"}`}
                >
                  {mode === "AT_CLINIC" ? "Pay at the clinic" : "Pay online when booking"}
                </button>
              ))}
            </div>
            <span className="font-body text-body-sm text-on-surface-variant">
              {form.paymentMode === "ONLINE" ? "Patients pay when they book, using the ways chosen below." : "Patients pay at the front desk on the day of the visit."}
            </span>
            {err("paymentMode")}
          </fieldset>

          <PaymentMethodsField
            form={form}
            update={update}
            payments={data.payments}
            storedQr={Boolean(existing?.hasUpiQr)}
            errorFor={(key) => err(key)}
          />

          <fieldset className="flex flex-col gap-1">
            <legend className="font-label text-label-lg text-on-surface">How patients can attend</legend>
            <div className="mt-1 flex flex-wrap gap-gutter-sm">
              {ALL_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={form.modes.includes(m)}
                  onClick={() => toggleMode(m)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-gutter-md py-1.5 font-label text-label-lg ${form.modes.includes(m) ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant"}`}
                >
                  <Icon name={modeMeta[m].icon} className="text-title-md" />
                  {modeMeta[m].label}
                </button>
              ))}
            </div>
            {err("modes")}
          </fieldset>

          {form.modes.includes("video") && (
            <fieldset className="flex flex-col gap-1">
              <legend className="font-label text-label-lg text-on-surface">Video calls use</legend>
              <div role="radiogroup" className="mt-1 grid grid-cols-1 gap-gutter-sm sm:grid-cols-3">
                {(["BUILT_IN", "GOOGLE_MEET", "ZOHO_MEETING"] as VideoProviderKey[]).map(videoOption)}
              </div>
              {provider && (!provider.connected.google || !provider.connected.zoho) && (
                <span className="font-body text-body-sm text-on-surface-variant">
                  To use their own Google Meet or Zoho Meeting, {provider.name} connects the account in{" "}
                  <Link href="/settings/integrations" className="text-primary underline underline-offset-4">
                    Settings, Integrations & Payments
                  </Link>
                  .
                </span>
              )}
              {err("videoProvider")}
            </fieldset>
          )}

          {form.modes.includes("in-clinic") && (
            <fieldset className="flex flex-col gap-1">
              <legend className="font-label text-label-lg text-on-surface">In-clinic visits at</legend>
              <div className="mt-1 flex flex-col gap-1">
                {data.outlets.map((o) => (
                  <label key={o.id} className="flex items-center gap-gutter-sm font-body text-body-md text-on-surface">
                    <input type="checkbox" checked={form.outletIds.includes(o.id)} onChange={() => toggleOutlet(o.id)} className="h-4 w-4 rounded-sm border-outline text-primary focus:ring-[3px] focus:ring-emerald/20" />
                    {o.name}, {o.branch}
                  </label>
                ))}
              </div>
              {err("outletIds")}
            </fieldset>
          )}

          <label className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
            <input type="checkbox" checked={form.requiresApproval} onChange={(e) => update({ requiresApproval: e.target.checked })} className="mt-1 h-4 w-4 rounded-sm border-outline text-primary focus:ring-[3px] focus:ring-emerald/20" />
            <span>
              Clinic approves each booking first
              <span className="block font-body text-body-sm text-on-surface-variant">Useful for procedures that need a prior consultation.</span>
            </span>
          </label>

          <div className="flex justify-end gap-gutter-sm">
            <button type="button" onClick={onClose} className="rounded-full border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50">
              {saving ? "Saving…" : existing ? "Save changes" : "Create booking type"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * A QR code for one booking link, drawn in the browser by the open-source `qrcode` library (MIT).
 * Nothing is stored: the code is made from the link each time it is shown.
 */
function BookingQr({ url, name, disabled }: { url: string; name: string; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const fileName = `booking-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "link"}.png`;

  useEffect(() => {
    if (!open || !url) return;
    let alive = true;
    QRCode.toDataURL(url, { width: 512, margin: 2, errorCorrectionLevel: "M", color: { dark: "#0a0a0a", light: "#ffffff" } })
      .then((src) => {
        if (!alive) return;
        setFailed(false);
        setImage(src);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [open, url]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
      >
        <Icon name="qr_code_2" className="text-title-md" />
        {open ? "Hide QR" : "Show QR"}
      </button>
      {open && (
        <div className="flex basis-full flex-col gap-gutter-md rounded-md bg-surface-container-low p-gutter-md sm:flex-row sm:items-center">
          <div className="flex h-40 w-40 shrink-0 items-center justify-center rounded-sm bg-surface">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element -- a generated data URL, not a file from the server
              <img src={image} alt={`QR code for the ${name} booking link`} width={160} height={160} className="h-40 w-40" />
            ) : failed ? (
              <span className="px-2 text-center font-body text-body-sm text-error">Could not make the QR code.</span>
            ) : (
              <Skeleton className="h-40 w-40" />
            )}
          </div>
          <div className="flex min-w-0 flex-col items-start gap-gutter-sm">
            <p className="font-body text-body-sm text-on-surface-variant">
              Patients scan this with their phone camera to open the booking page for {name}. Print it for the front desk or add it to a poster.
            </p>
            {image && (
              <a
                href={image}
                download={fileName}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-gutter-md py-1.5 font-label text-label-lg text-on-primary hover:bg-primary-hover"
              >
                <Icon name="download" className="text-title-md" />
                Download PNG
              </a>
            )}
          </div>
        </div>
      )}
    </>
  );
}

/** The clinic's services (booking types), saved in the database and shown on the public booking page. */
export default function BookingTypesTab() {
  const currency = useCurrency();
  const outlet = useCurrentOutlet();
  const slug = useBookingSlug();
  const { data, error, loading, reload } = useApi<ServicesResponse>("/api/booking-types");
  const toast = useToast();
  // "new" opens an empty form; a service opens the same form filled in for editing.
  const [editing, setEditing] = useState<ServiceRow | "new" | null>(null);
  const [removing, setRemoving] = useState<ServiceRow | null>(null);
  const [turningOff, setTurningOff] = useState<ServiceRow | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Services offered at this branch, plus video and phone services, which are not tied to a branch.
  const visible = (data?.services ?? []).filter((s) => s.outletIds.includes(outlet.id) || !s.modes.includes("in-clinic"));
  const outletName = (id: string) => data?.outlets.find((o) => o.id === id)?.branch;

  const copy = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(id);
      toast.success("Booking link copied.");
      setTimeout(() => setCopied((c) => (c === id ? null : c)), 2000);
    } catch {
      window.prompt("Copy this booking link", url);
    }
  };

  /** Turns a service on or off. Returns an error message to show, or null when it worked. */
  const setActive = async (id: string, active: boolean): Promise<string | null> => {
    try {
      const res = await fetch(`/api/booking-types/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active }),
        cache: "no-store",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        return body?.error ?? "Could not change this service. Try again.";
      }
      await reload();
      return null;
    } catch {
      return "Oops, looks like your internet is not working. Check the connection and try again.";
    }
  };

  // Turning a live service off stops bookings straight away, so it is confirmed first. Turning it on is not.
  const toggle = async (service: ServiceRow) => {
    if (service.active) {
      setTurningOff(service);
      return;
    }
    setBusyId(service.id);
    const message = await setActive(service.id, true);
    if (message) toast.error(message);
    setBusyId(null);
  };

  const removeService = async (service: ServiceRow): Promise<string | null> => {
    try {
      const res = await fetch(`/api/booking-types/${service.id}`, { method: "DELETE", cache: "no-store" });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        return body?.error ?? "Could not delete this service. Try again.";
      }
      return null;
    } catch {
      return "Oops, looks like your internet is not working. Check the connection and try again.";
    }
  };

  if (error && !data) {
    return (
      <div role="alert" className="flex flex-col gap-gutter-sm rounded-md bg-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-error-container sm:flex-row sm:items-center sm:justify-between">
        <span>Could not load your services. {error}</span>
        <button type="button" onClick={() => void reload()} className="shrink-0 rounded-full border border-current px-gutter-md py-1.5 font-label text-label-lg">
          Try again
        </button>
      </div>
    );
  }
  if (loading) {
    return (
      <div role="status" aria-label="Loading services" className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="card-shadow flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface p-gutter-lg">
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </div>
    );
  }
  if (!data) return null;

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="font-body text-body-md text-on-surface-variant">Services patients can book at {outlet.branch}, and online. Turn one off to hide it from the booking page.</p>
        {data.canManage && data.providers.length > 0 && (
          <button type="button" onClick={() => setEditing("new")} className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-gutter-md py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover">
            <Icon name="add" className="text-title-md" />
            New booking type
          </button>
        )}
      </div>

      {data.providers.length === 0 && (
        <p className="rounded-md border border-dashed border-outline-variant p-gutter-lg font-body text-body-md text-on-surface-variant">
          Add a doctor in{" "}
          <Link href="/staff" className="text-primary underline underline-offset-4">
            Team and roles
          </Link>{" "}
          before creating services.
        </p>
      )}

      {data.providers.length > 0 && visible.length === 0 && (
        <p className="rounded-md border border-dashed border-outline-variant p-gutter-lg text-center font-body text-body-md text-on-surface-variant">No services at {outlet.branch} yet.</p>
      )}

      <ul className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
        {visible.map((t) => {
          const url = slug ? bookingLink(slug, `?type=${t.id}`) : "";
          return (
            <li key={t.id} className={`card-shadow flex flex-col gap-gutter-md rounded-lg border bg-surface p-gutter-lg ${t.active ? "border-outline-variant" : "border-dashed border-outline-variant opacity-70"}`}>
              <div className="flex items-start justify-between gap-gutter-md">
                <div className="min-w-0">
                  <h3 className="font-title text-title-lg text-on-surface">{t.name}</h3>
                  <p className="font-body text-body-sm text-on-surface-variant">{t.description || "No description"}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={t.active}
                  aria-label={`${t.name} bookable online`}
                  disabled={!data.canManage || busyId === t.id}
                  onClick={() => toggle(t)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-state-change disabled:opacity-60 ${t.active ? "bg-primary" : "bg-surface-container-high"}`}
                >
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-all duration-state-change ${t.active ? "left-[22px]" : "left-0.5"}`} />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {t.modes.map((m) => (
                  <ModeBadge key={m} mode={m} />
                ))}
                {t.requiresApproval && <Badge tone="warning">Needs approval</Badge>}
                <Badge tone="neutral">{PAYMENT_LABEL[t.paymentMode]}</Badge>
                {t.videoProvider && <Badge tone="info">{VIDEO_PROVIDER_LABEL[t.videoProvider]}</Badge>}
              </div>
              <dl className="grid grid-cols-3 gap-gutter-sm font-body text-body-sm">
                <div>
                  <dt className="text-on-surface-variant">Duration</dt>
                  <dd className="font-label text-label-lg text-on-surface">{t.durationMin} min</dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Fee</dt>
                  <dd className="font-label text-label-lg text-on-surface">{formatMoney(t.price, currency)}</dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Provided by</dt>
                  <dd className="truncate font-label text-label-lg text-on-surface">{t.providerName}</dd>
                </div>
              </dl>
              {t.modes.includes("in-clinic") && (
                <p className="flex items-start gap-1.5 font-body text-body-sm text-on-surface-variant">
                  <Icon name="location_on" className="text-title-md" />
                  {t.outletIds.map(outletName).filter(Boolean).join(", ")}
                </p>
              )}
              <div className="mt-auto flex flex-wrap gap-gutter-sm border-t border-outline-variant pt-gutter-md">
                <button
                  type="button"
                  onClick={() => copy(t.id, url)}
                  disabled={!t.active || !slug}
                  className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
                >
                  <Icon name={copied === t.id ? "check" : "link"} className="text-title-md" />
                  {copied === t.id ? "Link copied" : "Copy link"}
                </button>
                <BookingQr url={url} name={t.name} disabled={!t.active || !slug} />
                {slug && (
                  <Link
                    href={`/book/${slug}?type=${t.id}`}
                    target="_blank"
                    className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low"
                  >
                    <Icon name="open_in_new" className="text-title-md" />
                    Preview
                  </Link>
                )}
                {data.canManage && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditing(t)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low"
                    >
                      <Icon name="edit" className="text-title-md" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemoving(t)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-error hover:bg-error-container/40"
                    >
                      <Icon name="delete" className="text-title-md" />
                      Delete
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {editing && (
        <NewServiceDialog
          data={data}
          outletId={outlet.id}
          existing={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void reload();
          }}
        />
      )}

      {removing && (
        <ConfirmDialog
          title={`Delete “${removing.name}”?`}
          body="Patients will no longer see it on the booking page, and its booking link and QR code will stop working. This cannot be undone."
          confirmLabel="Delete service"
          busyLabel="Deleting…"
          danger
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            const message = await removeService(removing);
            if (message) return message;
            setRemoving(null);
            void reload();
            return null;
          }}
        />
      )}

      {turningOff && (
        <ConfirmDialog
          title={`Turn off “${turningOff.name}”?`}
          body="This service is live. While it is off, patients cannot book it on the booking page, through its link or with its QR code, until you turn it on again. Bookings already made are not changed."
          confirmLabel="Turn off"
          busyLabel="Turning off…"
          danger
          onClose={() => setTurningOff(null)}
          onConfirm={async () => {
            const message = await setActive(turningOff.id, false);
            if (message) return message;
            setTurningOff(null);
            return null;
          }}
        />
      )}
    </div>
  );
}
