"use client";

import BrandMark from "@/components/brand/brand-mark";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Avatar, Icon } from "@/components/app/ui";
import { modeMeta } from "./booking-ui";
import {
  addDaysISO,
  dayLabelLong,
  formatTime12,
  icsFor,
  locationsFor,
  ONLINE,
  slotsFor,
  toMinutes,
  type Booking,
  type BookingType,
  type VisitMode,
} from "@/lib/booking-data";
import { formatMoney } from "@/lib/money";
import type { PublicBookingPage, PublicBusyTime, PublicPaymentStart } from "@/lib/public-booking-types";
import { PhoneField } from "@/components/onboarding/ui";
import BookingPayment from "./booking-payment";
import { emailError } from "@/lib/auth/validation";
import { DEFAULT_COUNTRY, phoneError, splitPhone } from "@/lib/phone";
import { useToast } from "@/components/toast";

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
const label = "flex flex-col gap-1 font-label text-label-lg text-on-surface";
const steps = ["Service", "How and where", "Date and time", "Your details"] as const;
const DAYS_SHOWN = 14;

function Logo() {
  return (
    <BrandMark size={32} />
  );
}

export default function BookingFlow({ page }: { page: PublicBookingPage }) {
  const money = (n: number) => formatMoney(n, page.currency);
  const query = useSearchParams();
  // The clinic's live data from the server. Local names keep the rest of this file readable.
  const clinic = { name: page.clinicName };
  const bookingTypes = page.bookingTypes;
  const outlets = page.outlets;
  const doctors = page.doctors;
  const doctorName = (id: string) => doctors.find((d) => d.id === id)?.name ?? "Doctor";
  const locationName = (id: string) => {
    if (id === ONLINE) return "Online";
    const o = outlets.find((x) => x.id === id);
    return o ? `${o.name}, ${o.branch}` : "Unknown location";
  };
  const preset = bookingTypes.find((t) => t.active && t.id === query.get("type"));

  const [step, setStep] = useState(preset ? 1 : 0);
  const [typeId, setTypeId] = useState(preset?.id ?? "");
  const [mode, setMode] = useState<VisitMode | "">(preset?.modes.length === 1 ? preset.modes[0] : "");
  const [locationId, setLocationId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [details, setDetails] = useState({ name: "", email: "", phone: "", phoneCountry: DEFAULT_COUNTRY as string, reason: "", returning: "new", consent: false, portalCode: "" });
  // Whether the portal code and date of birth matched a record. Only a match fills in the details and links the visit.
  const [match, setMatch] = useState<"idle" | "checking" | "found" | "missing">("idle");
  // Times booked during this visit, added to the busy times the server sent.
  const [booked, setBooked] = useState<PublicBusyTime[]>([]);
  const [done, setDone] = useState<Booking | null>(null);
  // A visit paid online waits here, as the last step, until the patient has paid or sent the screenshot.
  const [paying, setPaying] = useState<{ visitId: string; start: PublicPaymentStart; booking: Booking } | null>(null);
  const [paidVia, setPaidVia] = useState<"razorpay" | "upi" | null>(null);
  const [sending, setSending] = useState(false);
  const toast = useToast();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const type = bookingTypes.find((t) => t.id === typeId);
  // A service paid online adds a payment step at the end.
  const stepLabels: readonly string[] = type?.onlinePayment ? [...steps, "Payment"] : steps;
  const locs =type && mode ? locationsFor(type, mode, page.availability) : [];
  const loc = mode === "in-clinic" ? (locs.includes(locationId) ? locationId : "") : locs[0] ?? "";

  // 14 days of slots is cheap to work out on every render.
  const busy = [...page.busy, ...booked];
  const days =
    type && loc
      ? Array.from({ length: DAYS_SHOWN }, (_, i) => {
          const d = addDaysISO(page.now.date, i);
          return {
            date: d,
            slots: slotsFor({ type, locationId: loc, date: d, taken: busy, avail: page.availability, rules: page.rules, off: page.daysOff, now: page.now }),
          };
        })
      : [];
  const activeDate = date && days.some((d) => d.date === date) ? date : (days.find((d) => d.slots.length)?.date ?? "");
  const daySlots = days.find((d) => d.date === activeDate)?.slots ?? [];

  const chooseType = (t: BookingType) => {
    setTypeId(t.id);
    setMode(t.modes.length === 1 ? t.modes[0] : "");
    setLocationId("");
    setDate("");
    setTime("");
    setStep(1);
  };

  // Clears one field's message as soon as the patient edits that field.
  const clearFieldError = (key: string) =>
    setFieldErrors((errs) => {
      if (!errs[key]) return errs;
      const next = { ...errs };
      delete next[key];
      return next;
    });

  // The code as typed, digits only. Only the answer for the latest code is shown, so a slow reply cannot overwrite a newer one.
  const latestCode = useRef("");

  // Runs as soon as a full 8-digit code is typed, and fills in the details. The server checks the code again on booking.
  const findMyDetails = async (code: string) => {
    setMatch("checking");
    try {
      const res = await fetch(`/api/book/${page.slug}/lookup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ portalCode: code }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (latestCode.current !== code) return;
      if (!res.ok || !body) {
        setMatch("missing");
        return;
      }
      const parts = splitPhone(body.phone);
      setDetails((d) => ({ ...d, name: body.fullName ?? "", email: body.email ?? "", phone: parts.national, phoneCountry: parts.country }));
      setFieldErrors({});
      setMatch("found");
    } catch {
      if (latestCode.current !== code) return;
      setMatch("missing");
      toast.error("Oops, looks like your internet is not working. Check the connection and try again.");
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!type || !mode || !loc || !time || sending) return;

    // Same rules as the server, so the patient sees a problem before the request is sent.
    const problems: Record<string, string> = {};
    const emailProblem = emailError(details.email);
    if (emailProblem) problems.email = emailProblem;
    const phone = details.phone.trim();
    if (phone) {
      const phoneProblem = phoneError(details.phoneCountry, phone);
      if (phoneProblem) problems.phone = phoneProblem;
    } else {
      problems.phone = mode === "phone" ? "Enter a phone number so the doctor can call you." : "Enter your phone number.";
    }
    if (Object.keys(problems).length > 0) {
      setFieldErrors(problems);
      return;
    }

    setSending(true);
    setFieldErrors({});
    try {
      const res = await fetch(`/api/book/${page.slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          typeId: type.id,
          locationId: loc,
          mode,
          date: activeDate,
          time,
          name: details.name,
          email: details.email,
          phone: details.phone,
          phoneCountry: details.phoneCountry,
          note: details.reason,
          consent: details.consent,
          // Sent only once they have matched a record. The server checks the code again before linking the visit.
          portalCode: details.returning === "returning" && match === "found" ? details.portalCode : "",
        }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        const serverFieldErrors: Record<string, string> = body?.fieldErrors ?? {};
        setFieldErrors(serverFieldErrors);
        // Email and phone problems show under their fields. Any other field problem is listed in the message.
        const elsewhere = Object.entries(serverFieldErrors)
          .filter(([key]) => key !== "email" && key !== "phone")
          .map(([, message]) => message);
        toast.error([body?.error ?? "Could not book this visit. Try again.", ...elsewhere].join(" "));
        if (res.status === 409) {
          // The time was taken meanwhile: send the patient back to pick another.
          setTime("");
          setStep(2);
        }
        return;
      }
      setBooked((list) => [...list, { doctorId: type.doctorId, date: activeDate, time, durationMin: type.durationMin, status: "confirmed" }]);
      const booking: Booking = {
        id: body.id,
        date: activeDate,
        time,
        durationMin: type.durationMin,
        doctorId: type.doctorId,
        locationId: loc,
        mode,
        typeId: type.id,
        patientName: details.name.trim(),
        patientEmail: details.email.trim(),
        source: "online",
        status: body.status === "PENDING_APPROVAL" ? "pending" : "confirmed",
        note: details.reason.trim() || undefined,
      };
      if (type.onlinePayment && body.payment) {
        setPaying({ visitId: body.id, start: body.payment, booking });
        setStep(4);
        return;
      }
      setDone(booking);
    } catch {
      toast.error("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setSending(false);
    }
  };

  const downloadIcs = (b: Booking) => {
    const t = bookingTypes.find((x) => x.id === b.typeId);
    const outlet = outlets.find((o) => o.id === b.locationId);
    const where = b.locationId === ONLINE ? (b.mode === "video" ? "Video call (link sent by email)" : "Phone call from the clinic") : `${outlet?.name}, ${outlet?.branch}, ${outlet?.address}`;
    const ics = icsFor({
      title: `${t?.name ?? "Appointment"} with ${doctorName(b.doctorId)}`,
      date: b.date,
      time: b.time,
      durationMin: b.durationMin,
      location: where,
      description: `${modeMeta[b.mode].label} visit booked online with ${clinic.name}.`,
    });
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "appointment.ics";
    a.click();
    URL.revokeObjectURL(url);
  };

  const reset = () => {
    setDone(null);
    setPaying(null);
    setPaidVia(null);
    setStep(0);
    setTypeId("");
    setMode("");
    setLocationId("");
    setDate("");
    setTime("");
  };

  const outletOf = (id: string) => outlets.find((o) => o.id === id);
  const groups = [
    { label: "Morning", items: daySlots.filter((s) => toMinutes(s) < 12 * 60) },
    { label: "Afternoon", items: daySlots.filter((s) => toMinutes(s) >= 12 * 60 && toMinutes(s) < 17 * 60) },
    { label: "Evening", items: daySlots.filter((s) => toMinutes(s) >= 17 * 60) },
  ].filter((g) => g.items.length);

  // ---------- summary ----------
  const summary = (
    <aside className="card-shadow flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface p-gutter-lg lg:sticky lg:top-gutter-lg" aria-label="Your booking">
      <p className="font-title text-title-md text-on-surface">Your booking</p>
      {!type ? (
        <p className="font-body text-body-md text-on-surface-variant">Choose a service to get started.</p>
      ) : (
        <dl className="flex flex-col gap-gutter-sm font-body text-body-md">
          <div className="flex items-center gap-gutter-sm">
            <Avatar name={doctorName(type.doctorId)} size="sm" />
            <div>
              <dt className="sr-only">Doctor</dt>
              <dd className="font-label text-label-lg text-on-surface">{doctorName(type.doctorId)}</dd>
              <dd className="font-body text-body-sm text-on-surface-variant">{doctors.find((d) => d.id === type.doctorId)?.speciality}</dd>
            </div>
          </div>
          <div>
            <dt className="font-label text-label-md text-on-surface-variant">Service</dt>
            <dd className="text-on-surface">
              {type.name} · {type.durationMin} min
            </dd>
          </div>
          {mode && (
            <div>
              <dt className="font-label text-label-md text-on-surface-variant">How</dt>
              <dd className="text-on-surface">{modeMeta[mode].label}</dd>
            </div>
          )}
          {loc && mode === "in-clinic" && (
            <div>
              <dt className="font-label text-label-md text-on-surface-variant">Where</dt>
              <dd className="text-on-surface">{locationName(loc)}</dd>
              <dd className="font-body text-body-sm text-on-surface-variant">{outletOf(loc)?.address}</dd>
            </div>
          )}
          {time && (
            <div>
              <dt className="font-label text-label-md text-on-surface-variant">When</dt>
              <dd className="text-on-surface">
                {dayLabelLong(activeDate, page.dateFormat)}, {formatTime12(time)}
              </dd>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-outline-variant pt-gutter-sm">
            <dt className="font-label text-label-lg text-on-surface">Fee</dt>
            <dd className="font-label text-label-lg tabular-nums text-on-surface">{money(type.price)}</dd>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">
            {type.onlinePayment ? "Pay online to confirm your visit." : `Pay at the clinic${mode && mode !== "in-clinic" ? " or by the link sent before your visit" : ""}.`}
          </p>
        </dl>
      )}
    </aside>
  );

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-outline-variant bg-surface">
        <div className="mx-auto flex h-16 max-w-[1100px] items-center justify-between gap-gutter-md px-gutter-md md:px-page-margin">
          <div className="flex items-center gap-gutter-sm">
            <Logo />
            <div>
              <p className="font-title text-title-md leading-tight text-on-surface">{clinic.name}</p>
              <p className="font-body text-body-sm text-on-surface-variant">Book an appointment · {outlets.length} locations</p>
            </div>
          </div>
          <Link href="/login?as=patient" className="hidden whitespace-nowrap rounded-sm px-gutter-md py-2 font-label text-label-lg text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface sm:inline-flex">
            Patient sign in
          </Link>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-[1100px] flex-1 px-gutter-md py-gutter-xl md:px-page-margin">
        {done ? (
          <section className="card-shadow mx-auto flex max-w-xl flex-col items-center gap-gutter-md rounded-xl border border-outline-variant bg-surface p-gutter-xl text-center" aria-live="polite">
            <span className={`flex h-14 w-14 items-center justify-center rounded-full ${done.status === "pending" || paidVia === "upi" ? "bg-warning-container text-on-warning-container" : "bg-success-container text-on-success-container"}`}>
              <Icon name={paidVia === "upi" ? "receipt_long" : done.status === "pending" ? "hourglass_top" : "event_available"} className="text-headline-md" />
            </span>
            <h1 className="font-headline text-headline-md text-on-surface">
              {paidVia === "upi" ? "Payment sent" : done.status === "pending" ? "Request sent" : "You're booked"}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {paidVia === "upi"
                ? `We have your payment screenshot. ${clinic.name} will check it and confirm your visit.`
                : done.status === "pending"
                  ? `${clinic.name} will confirm your time and email ${done.patientEmail}.`
                  : `A confirmation goes to ${done.patientEmail}.`}{" "}
              Emails are sent once messaging is connected.
            </p>
            <dl className="w-full rounded-md bg-background p-gutter-md text-left font-body text-body-md">
              <div className="flex justify-between gap-gutter-md py-1">
                <dt className="text-on-surface-variant">When</dt>
                <dd className="text-right text-on-surface">
                  {dayLabelLong(done.date, page.dateFormat)}, {formatTime12(done.time)}
                </dd>
              </div>
              <div className="flex justify-between gap-gutter-md py-1">
                <dt className="text-on-surface-variant">With</dt>
                <dd className="text-right text-on-surface">{doctorName(done.doctorId)}</dd>
              </div>
              <div className="flex justify-between gap-gutter-md py-1">
                <dt className="text-on-surface-variant">How</dt>
                <dd className="text-right text-on-surface">
                  {modeMeta[done.mode].label}
                  {done.locationId !== ONLINE ? ` · ${locationName(done.locationId)}` : ""}
                </dd>
              </div>
              {paidVia && (
                <div className="flex justify-between gap-gutter-md py-1">
                  <dt className="text-on-surface-variant">Payment</dt>
                  <dd className="text-right text-on-surface">{paidVia === "razorpay" ? "Paid online with Razorpay" : "Screenshot sent, waiting for the clinic"}</dd>
                </div>
              )}
            </dl>
            <p className="font-body text-body-sm text-on-surface-variant">{modeMeta[done.mode].hint}. To change or cancel, use the link in your email.</p>
            <div className="flex flex-wrap justify-center gap-gutter-sm">
              <button type="button" onClick={() => downloadIcs(done)} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
                <Icon name="calendar_add_on" className="text-title-md" />
                Add to calendar
              </button>
              <button type="button" onClick={reset} className="rounded-full border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                Book another visit
              </button>
            </div>
          </section>
        ) : (
          <div className="flex flex-col gap-gutter-lg">
            <div>
              <h1 className="font-headline text-headline-lg-mobile text-on-surface md:text-headline-lg">Book an appointment</h1>
              <p className="font-body text-body-md text-on-surface-variant">Choose a service, how you&apos;d like to be seen, and a time that suits you.</p>
            </div>

            {/* Progress */}
            <ol className="flex flex-wrap items-center gap-x-gutter-md gap-y-1" aria-label="Booking steps">
              {stepLabels.map((s, i) => {
                const reachable = i <= step;
                return (
                  <li key={s} className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!reachable}
                      onClick={() => setStep(i)}
                      aria-current={i === step ? "step" : undefined}
                      className={`flex items-center gap-1.5 font-label text-label-lg ${i === step ? "text-primary" : reachable ? "text-on-surface hover:underline" : "text-on-surface-variant"}`}
                    >
                      <span className={`flex h-6 w-6 items-center justify-center rounded-full text-label-md ${i < step ? "bg-success text-on-success" : i === step ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface"}`}>
                        {i < step ? <Icon name="check" className="text-[14px]" /> : i + 1}
                      </span>
                      {s}
                    </button>
                    {i < stepLabels.length - 1 && <span className="hidden h-px w-6 bg-outline-variant sm:block" aria-hidden="true" />}
                  </li>
                );
              })}
            </ol>

            <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-3">
              <section className="flex flex-col gap-gutter-lg lg:col-span-2">
                {/* Step 1: service */}
                {step === 0 && !bookingTypes.some((t) => t.active) && (
                  <div className="card-shadow rounded-lg border border-outline-variant bg-surface p-gutter-lg">
                    <p className="font-title text-title-md text-on-surface">No services are open for online booking yet</p>
                    <p className="mt-1 font-body text-body-md text-on-surface-variant">Please contact {clinic.name} directly to book a visit.</p>
                  </div>
                )}
                {step === 0 &&
                  doctors.map((d) => {
                    const list = bookingTypes.filter((t) => t.active && t.doctorId === d.id);
                    if (!list.length) return null;
                    return (
                      <div key={d.id} className="card-shadow rounded-lg border border-outline-variant bg-surface">
                        <div className="flex items-center gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
                          <Avatar name={d.name} />
                          <div>
                            <p className="font-title text-title-md text-on-surface">{d.name}</p>
                            <p className="font-body text-body-sm text-on-surface-variant">
                              {d.speciality} · {[...new Set(bookingTypes.filter((t) => t.doctorId === d.id).flatMap((t) => t.outletIds))].map((id) => outlets.find((o) => o.id === id)?.branch).filter(Boolean).join(", ")}
                            </p>
                          </div>
                        </div>
                        <ul className="divide-y divide-outline-variant">
                          {list.map((t) => (
                            <li key={t.id}>
                              <button type="button" onClick={() => chooseType(t)} className="flex w-full items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md text-left hover:bg-surface-container-low">
                                <span className="min-w-0">
                                  <span className="block font-label text-label-lg text-on-surface">{t.name}</span>
                                  <span className="block font-body text-body-sm text-on-surface-variant">{t.description}</span>
                                  <span className="mt-1 flex flex-wrap items-center gap-x-gutter-sm gap-y-1 font-body text-body-sm text-on-surface-variant">
                                    <span className="inline-flex items-center gap-1">
                                      <Icon name="schedule" className="text-[14px]" />
                                      {t.durationMin} min
                                    </span>
                                    {t.modes.map((m) => (
                                      <span key={m} className="inline-flex items-center gap-1">
                                        <Icon name={modeMeta[m].icon} className="text-[14px]" />
                                        {modeMeta[m].label}
                                      </span>
                                    ))}
                                    {t.requiresApproval && <span>· Clinic confirms</span>}
                                    {t.onlinePayment && <span>· Pay online</span>}
                                  </span>
                                </span>
                                <span className="flex shrink-0 items-center gap-gutter-sm">
                                  <span className="font-label text-label-lg tabular-nums text-on-surface">{money(t.price)}</span>
                                  <Icon name="chevron_right" className="text-title-lg text-on-surface-variant" />
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}

                {/* Step 2: mode and outlet */}
                {step === 1 && type && (
                  <div className="card-shadow flex flex-col gap-gutter-lg rounded-lg border border-outline-variant bg-surface p-gutter-lg">
                    <fieldset>
                      <legend className="font-title text-title-md text-on-surface">How would you like to be seen?</legend>
                      <div className="mt-gutter-sm grid grid-cols-1 gap-gutter-sm sm:grid-cols-3">
                        {type.modes.map((m) => {
                          const available = locationsFor(type, m, page.availability).length > 0;
                          const selected = mode === m;
                          return (
                            <button
                              key={m}
                              type="button"
                              disabled={!available}
                              aria-pressed={selected}
                              onClick={() => {
                                setMode(m);
                                setLocationId("");
                                setDate("");
                                setTime("");
                              }}
                              className={`flex flex-col items-start gap-1 rounded-md border p-gutter-md text-left transition-colors disabled:opacity-50 ${selected ? "border-primary bg-soft-mint" : "border-outline-variant hover:border-outline"}`}
                            >
                              <Icon name={modeMeta[m].icon} className="text-title-lg text-primary" />
                              <span className="font-label text-label-lg text-on-surface">{modeMeta[m].label}</span>
                              <span className="font-body text-body-sm text-on-surface-variant">{available ? modeMeta[m].hint : "Not offered right now"}</span>
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>
                    {mode === "in-clinic" && (
                      <fieldset>
                        <legend className="font-title text-title-md text-on-surface">Which location?</legend>
                        <div className="mt-gutter-sm grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
                          {locs.map((id) => {
                            const o = outletOf(id);
                            const selected = loc === id;
                            return (
                              <button
                                key={id}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => {
                                  setLocationId(id);
                                  setDate("");
                                  setTime("");
                                }}
                                className={`flex items-start gap-gutter-sm rounded-md border p-gutter-md text-left transition-colors ${selected ? "border-primary bg-soft-mint" : "border-outline-variant hover:border-outline"}`}
                              >
                                <Icon name="location_on" className="mt-0.5 text-title-md text-primary" />
                                <span>
                                  <span className="block font-label text-label-lg text-on-surface">
                                    {o?.name}, {o?.branch}
                                  </span>
                                  <span className="block font-body text-body-sm text-on-surface-variant">{o?.address}</span>
                                  <span className="block font-body text-body-sm text-on-surface-variant">{o?.hours}</span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>
                    )}
                    <div className="flex justify-between gap-gutter-sm">
                      <button type="button" onClick={() => setStep(0)} className="inline-flex items-center gap-1 rounded-full border border-outline-variant px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                        <Icon name="arrow_back" className="text-title-md" />
                        Back
                      </button>
                      <button type="button" disabled={!mode || !loc} onClick={() => setStep(2)} className="inline-flex items-center gap-1 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50">
                        Choose a time
                        <Icon name="arrow_forward" className="text-title-md" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Step 3: date and time */}
                {step === 2 && type && (
                  <div className="card-shadow flex flex-col gap-gutter-lg rounded-lg border border-outline-variant bg-surface p-gutter-lg">
                    <div>
                      <p className="font-title text-title-md text-on-surface">Pick a day</p>
                      <div role="group" aria-label="Days" className="mt-gutter-sm flex gap-gutter-sm overflow-x-auto pb-1">
                        {days.map((d) => {
                          const selected = d.date === activeDate;
                          const count = d.slots.length;
                          return (
                            <button
                              key={d.date}
                              type="button"
                              disabled={!count}
                              aria-pressed={selected}
                              onClick={() => {
                                setDate(d.date);
                                setTime("");
                              }}
                              className={`flex w-[72px] shrink-0 flex-col items-center rounded-md border px-1 py-gutter-sm transition-colors disabled:opacity-40 ${
                                selected ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface text-on-surface hover:border-outline"
                              }`}
                            >
                              <span className={`font-label text-label-sm uppercase ${selected ? "text-soft-mint" : "text-on-surface-variant"}`}>
                                {d.date === page.now.date ? "Today" : new Date(`${d.date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })}
                              </span>
                              <span className="font-title text-title-lg tabular-nums">{Number(d.date.slice(8, 10))}</span>
                              <span className={`font-label text-label-sm ${selected ? "text-soft-mint" : "text-on-surface-variant"}`}>{count ? `${count} free` : "None"}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <p className="font-title text-title-md text-on-surface">{activeDate ? `Times on ${dayLabelLong(activeDate, page.dateFormat)}` : "No free times in the next two weeks"}</p>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        Times are in the clinic&apos;s local time{mode === "video" || mode === "phone" ? ". If you're abroad, check the time difference" : ""}.
                      </p>
                      {groups.map((g) => (
                        <div key={g.label} className="mt-gutter-md">
                          <p className="font-label text-label-md text-on-surface-variant">{g.label}</p>
                          <div className="mt-1 grid grid-cols-3 gap-gutter-sm sm:grid-cols-5">
                            {g.items.map((s) => (
                              <button
                                key={s}
                                type="button"
                                aria-pressed={time === s}
                                onClick={() => setTime(s)}
                                className={`rounded-sm py-2.5 font-label text-label-lg tabular-nums transition-colors ${time === s ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface hover:border-primary"}`}
                              >
                                {formatTime12(s)}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-between gap-gutter-sm">
                      <button type="button" onClick={() => setStep(1)} className="inline-flex items-center gap-1 rounded-full border border-outline-variant px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                        <Icon name="arrow_back" className="text-title-md" />
                        Back
                      </button>
                      <button
                        type="button"
                        disabled={!time}
                        onClick={() => {
                          setDate(activeDate);
                          setStep(3);
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50"
                      >
                        Continue
                        <Icon name="arrow_forward" className="text-title-md" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Step 5: payment, for a service paid online */}
                {step === 4 && paying && (
                  <div className="card-shadow rounded-lg border border-outline-variant bg-surface p-gutter-lg">
                    <BookingPayment
                      slug={page.slug}
                      clinicName={clinic.name}
                      visitId={paying.visitId}
                      start={paying.start}
                      money={money}
                      onPaid={(via) => {
                        setPaidVia(via);
                        setDone(paying.booking);
                        setPaying(null);
                      }}
                    />
                  </div>
                )}

                {/* Step 4: details */}
                {step === 3 && type && (
                  <form onSubmit={submit} className="card-shadow flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface p-gutter-lg">
                    <p className="font-title text-title-md text-on-surface">Your details</p>
                    <fieldset className="flex flex-wrap gap-gutter-sm">
                      <legend className="sr-only">Have you visited before?</legend>
                      {[
                        { v: "new", l: "First visit" },
                        { v: "returning", l: "I've visited before" },
                      ].map((o) => (
                        <button
                          key={o.v}
                          type="button"
                          aria-pressed={details.returning === o.v}
                          onClick={() => setDetails({ ...details, returning: o.v })}
                          className={`rounded-full px-gutter-md py-1.5 font-label text-label-lg ${details.returning === o.v ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant"}`}
                        >
                          {o.l}
                        </button>
                      ))}
                    </fieldset>
                    {details.returning === "returning" && (
                      <div className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-low p-gutter-md">
                        <p className="font-label text-label-lg text-on-surface">Find your details</p>
                        <label className={label}>
                          Portal code
                          <input
                            inputMode="numeric"
                            autoComplete="off"
                            value={details.portalCode}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/\D/g, "");
                              setDetails({ ...details, portalCode: e.target.value });
                              latestCode.current = digits;
                              if (digits.length === 8) void findMyDetails(digits);
                              else setMatch("idle");
                            }}
                            placeholder="8 digits from your clinic"
                            className={input}
                          />
                        </label>
                        <div className="flex flex-wrap items-center gap-gutter-sm">
                          {match === "checking" && <span className="font-body text-body-sm text-on-surface-variant">Looking up your record…</span>}
                          {match === "found" && <span className="font-body text-body-sm text-success">Found your record. Check the details below.</span>}
                          {match === "missing" && (
                            <span className="font-body text-body-sm text-error">
                              We could not find a record with that code. Check it, or fill in your details below.
                            </span>
                          )}
                          {match === "idle" && (
                            <span className="font-body text-body-sm text-on-surface-variant">Type the 8-digit code from your clinic. Your details fill in by themselves.</span>
                          )}
                        </div>
                      </div>
                    )}
                    <label className={label}>
                      Full name
                      <input required autoComplete="name" value={details.name} onChange={(e) => setDetails({ ...details, name: e.target.value })} className={input} />
                    </label>
                    <label className={label}>
                      Email
                      <input
                        required
                        type="email"
                        autoComplete="email"
                        value={details.email}
                        onChange={(e) => {
                          setDetails({ ...details, email: e.target.value });
                          clearFieldError("email");
                        }}
                        placeholder="name@example.com"
                        aria-invalid={fieldErrors.email ? true : undefined}
                        aria-describedby={fieldErrors.email ? "booking-email-error" : undefined}
                        className={input}
                      />
                      {fieldErrors.email && (
                        <span id="booking-email-error" className="font-body text-body-sm text-error">
                          {fieldErrors.email}
                        </span>
                      )}
                    </label>
                    <PhoneField
                      id="booking-phone"
                      label="Phone"
                      country={details.phoneCountry}
                      national={details.phone}
                      onCountry={(code) => {
                        setDetails({ ...details, phoneCountry: code });
                        clearFieldError("phone");
                      }}
                      onNational={(value) => {
                        setDetails({ ...details, phone: value });
                        clearFieldError("phone");
                      }}
                      error={fieldErrors.phone}
                      hint={mode === "phone" ? "The doctor will call this number." : undefined}
                    />
                    <label className={label}>
                      Reason for visit (optional)
                      <textarea rows={3} value={details.reason} onChange={(e) => setDetails({ ...details, reason: e.target.value })} placeholder="A few words help the doctor prepare" className={`${input} resize-y`} />
                    </label>
                    <label className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
                      <input type="checkbox" required checked={details.consent} onChange={(e) => setDetails({ ...details, consent: e.target.checked })} className="mt-1 h-4 w-4 rounded-sm border-outline text-primary focus:ring-[3px] focus:ring-emerald/20" />
                      <span>
                        I agree that {clinic.name} stores these details to manage my appointment, as described in the{" "}
                        <Link href="#" className="text-primary underline underline-offset-4">
                          privacy notice
                        </Link>
                        .
                      </span>
                    </label>
                    <p className="rounded-sm bg-surface-container-low px-gutter-md py-2 font-body text-body-sm text-on-surface-variant">
                      If this is an emergency, do not book online. Call your local emergency number.
                    </p>
                    <div className="flex justify-between gap-gutter-sm">
                      <button type="button" onClick={() => setStep(2)} className="inline-flex items-center gap-1 rounded-full border border-outline-variant px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                        <Icon name="arrow_back" className="text-title-md" />
                        Back
                      </button>
                      <button type="submit" disabled={sending} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-60">
                        <Icon name="event_available" className="text-title-md" />
                        {type.onlinePayment ? "Continue to payment" : type.requiresApproval ? "Send booking request" : "Confirm booking"}
                      </button>
                    </div>
                  </form>
                )}
              </section>
              {summary}
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-outline-variant bg-surface px-gutter-md py-gutter-md text-center font-body text-body-sm text-on-surface-variant">
        Online booking by Health, from Rasim Labs
      </footer>
    </div>
  );
}
