"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Badge, Card, CardHeader, Icon } from "../ui";
import { Skeleton } from "../skeleton";
import { useCurrentOutlet } from "../outlet-switcher";
import { useDateFormat, useDateFormatter } from "../workspace-context";
import { formatMoney } from "@/lib/money";
import type { PaymentView } from "@/lib/appointment-payment-view";
import { ModeBadge, modeMeta, sourceLabel, statusMeta } from "@/components/booking/booking-ui";
import {
  addDaysISO,
  bookingTypes,
  dayLabelLong,
  doctorName,
  formatTime12,
  locationName,
  locationsFor,
  MOCK_NOW,
  ONLINE,
  slotsFor,
  weekdayOf,
  type Booking,
  type BookingStatus,
  type VisitMode,
} from "@/lib/booking-data";
import { OFFLINE_MESSAGE, useApi } from "@/lib/use-api";
import { useToast } from "@/components/toast";

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
const label = "flex flex-col gap-1 font-label text-label-lg text-on-surface";

/** One appointment as the calendar shows it. Comes from GET /api/appointments. */
type CalendarAppointment = {
  id: string;
  date: string;
  time: string;
  durationMin: number;
  doctorId: string;
  doctorName: string;
  locationId: string;
  locationName: string;
  mode: VisitMode;
  typeName: string | null;
  patientId: string | null;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
  source: Booking["source"];
  status: BookingStatus;
  note: string | null;
  /** Online payment for a visit booked with "pay online". Null when the visit is paid at the clinic. */
  payment: PaymentView | null;
};

type CalendarData = {
  today: string;
  from: string;
  to: string;
  appointments: CalendarAppointment[];
  doctors: { id: string; name: string; outletIds: string[] }[];
};

const ENDPOINT = "/api/appointments";

/** The shape the new-booking dialog uses to avoid times that are already taken. */
const asBooking = (a: CalendarAppointment): Booking => ({
  id: a.id,
  date: a.date,
  time: a.time,
  durationMin: a.durationMin,
  doctorId: a.doctorId,
  locationId: a.locationId,
  mode: a.mode,
  typeId: "",
  patientName: a.patientName,
  patientEmail: a.patientEmail,
  source: a.source,
  status: a.status,
});

function NewBookingDialog({ doctorIds, taken, onClose, onBook }: { doctorIds: string[]; taken: Booking[]; onClose: () => void; onBook: (b: Booking) => void }) {
  const types = bookingTypes.filter((t) => t.active && doctorIds.includes(t.doctorId));
  const [typeId, setTypeId] = useState(types[0]?.id ?? "");
  const type = types.find((t) => t.id === typeId);
  const [mode, setMode] = useState<VisitMode>(type?.modes[0] ?? "in-clinic");
  const locs = type ? locationsFor(type, mode) : [];
  const [loc, setLoc] = useState(locs[0] ?? "");
  const [date, setDate] = useState(MOCK_NOW.date);
  const [time, setTime] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  const location = locs.includes(loc) ? loc : (locs[0] ?? "");
  const slots = type && location ? slotsFor({ type, locationId: location, date, taken }) : [];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!type || !time) return;
    onBook({
      id: `fd-${taken.length + 1}`,
      date,
      time,
      durationMin: type.durationMin,
      doctorId: type.doctorId,
      locationId: location,
      mode,
      typeId: type.id,
      patientName: name.trim(),
      patientEmail: email.trim(),
      source: "front-desk",
      status: "confirmed",
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 sm:items-center sm:p-gutter-md">
      <div role="dialog" aria-modal="true" aria-labelledby="nb-title" className="saas-shadow max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-xl border border-outline-variant bg-surface p-gutter-xl sm:rounded-xl">
        <div className="flex items-start justify-between gap-gutter-md">
          <div>
            <h2 id="nb-title" className="font-headline text-headline-md text-on-surface">New booking</h2>
            <p className="mt-1 font-body text-body-sm text-on-surface-variant">For a patient booking by phone or at the front desk.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex h-9 w-9 items-center justify-center rounded-sm bg-surface-container-low text-on-surface hover:bg-surface-container">
            <Icon name="close" className="text-title-md" />
          </button>
        </div>
        <form onSubmit={submit} className="mt-gutter-lg flex flex-col gap-gutter-md">
          <label className={label}>
            Booking type
            <select
              value={typeId}
              onChange={(e) => {
                const t = types.find((x) => x.id === e.target.value);
                setTypeId(e.target.value);
                setMode(t?.modes[0] ?? "in-clinic");
                setTime("");
              }}
              className={input}
            >
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} · {t.durationMin} min · {doctorName(t.doctorId)}
                </option>
              ))}
            </select>
          </label>
          {type && (
            <fieldset className="flex flex-col gap-1">
              <legend className="font-label text-label-lg text-on-surface">Mode</legend>
              <div className="mt-1 flex flex-wrap gap-gutter-sm">
                {type.modes.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => {
                      setMode(m);
                      setTime("");
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-gutter-md py-1.5 font-label text-label-lg ${mode === m ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant"}`}
                  >
                    <Icon name={modeMeta[m].icon} className="text-title-md" />
                    {modeMeta[m].label}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {mode === "in-clinic" && locs.length > 1 && (
            <label className={label}>
              Outlet
              <select value={location} onChange={(e) => { setLoc(e.target.value); setTime(""); }} className={input}>
                {locs.map((l) => (
                  <option key={l} value={l}>
                    {locationName(l)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className={label}>
            Date
            <input type="date" min={MOCK_NOW.date} value={date} onChange={(e) => { setDate(e.target.value); setTime(""); }} className={input} />
          </label>
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-lg text-on-surface">Time</span>
            {slots.length === 0 ? (
              <p className="rounded-sm bg-surface-container-low px-gutter-md py-2 font-body text-body-sm text-on-surface-variant">No free slots on this day. Try another date.</p>
            ) : (
              <div className="grid grid-cols-3 gap-gutter-sm sm:grid-cols-4">
                {slots.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={time === s}
                    onClick={() => setTime(s)}
                    className={`rounded-sm py-2 font-label text-label-lg tabular-nums ${time === s ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface hover:border-primary"}`}
                  >
                    {formatTime12(s)}
                  </button>
                ))}
              </div>
            )}
          </div>
          <label className={label}>
            Patient name
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className={input} />
          </label>
          <label className={label}>
            Patient email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="For the confirmation (optional)" className={input} />
          </label>
          <div className="flex justify-end gap-gutter-sm">
            <button type="button" onClick={onClose} className="rounded-sm border border-outline-variant bg-surface px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
              Cancel
            </button>
            <button type="submit" disabled={!time || !name.trim()} className="rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50">
              Book {time ? formatTime12(time) : "slot"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const PAYMENT_TONE = { awaiting: "neutral", "to-verify": "warning", paid: "success" } as const;
const PAYMENT_LABEL = { awaiting: "Awaiting payment", "to-verify": "To check", paid: "Paid" } as const;

/** Shows a visit's online payment: the screenshot the patient sent, and the clinic's check of it. */
function PaymentPanel({ visitId, initial, onChange }: { visitId: string; initial: PaymentView; onChange: (p: PaymentView) => void }) {
  const fmtDate = useDateFormatter();
  const [payment, setPayment] = useState(initial);
  const [proof, setProof] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const hasProof = payment.hasProof;

  // The screenshot is fetched only when the clinic opens the visit, not with every calendar row.
  useEffect(() => {
    if (!hasProof) return;
    let alive = true;
    fetch(`/api/appointments/${visitId}/payment`, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<{ proof?: string | null }>) : null))
      .then((body) => {
        if (alive) setProof(body?.proof ?? null);
      })
      .catch(() => {
        if (alive) setProof(null);
      });
    return () => {
      alive = false;
    };
  }, [visitId, hasProof]);

  const verdict = async (action: "received" | "not-received") => {
    setBusy(true);
    try {
      const res = await fetch(`/api/appointments/${visitId}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
        cache: "no-store",
      });
      const body = (await res.json().catch(() => null)) as { payment?: PaymentView | null; error?: string } | null;
      if (!res.ok || !body?.payment) {
        toast.error(body?.error ?? "Could not save the payment check. Try again.");
        return;
      }
      setPayment(body.payment);
      onChange(body.payment);
      toast.success(action === "received" ? "Payment marked as received." : "Payment marked as not received.");
      if (action === "not-received") setProof(undefined);
    } catch {
      toast.error("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const detail =
    payment.status === "paid"
      ? payment.method === "razorpay"
        ? "Paid through Razorpay. The visit was confirmed automatically."
        : `Confirmed by the clinic${payment.receivedAt ? ` on ${fmtDate(new Date(payment.receivedAt))}` : ""}.`
      : payment.status === "to-verify"
        ? "The patient uploaded a screenshot. Check the amount, the receiver's UPI ID and the time, then confirm."
        : payment.method === "razorpay"
          ? "The patient started a Razorpay payment. It confirms by itself once paid."
          : "Waiting for the patient to pay. Their time is held for 30 minutes.";

  return (
    <section aria-label="Online payment" className="mt-gutter-lg rounded-md border border-outline-variant p-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <p className="font-title text-title-md text-on-surface">
          {formatMoney(payment.amount, payment.currency)}
          <span className="font-body text-body-md text-on-surface-variant"> · {payment.method === "razorpay" ? "Razorpay" : payment.method === "upi" ? "UPI" : "Online"}</span>
        </p>
        <Badge tone={PAYMENT_TONE[payment.status]}>{PAYMENT_LABEL[payment.status]}</Badge>
      </div>
      <p className="mt-1 font-body text-body-sm text-on-surface-variant">{detail}</p>
      {payment.reference && (
        <p className="mt-1 font-body text-body-sm text-on-surface">
          Reference: <span className="tabular-nums">{payment.reference}</span>
        </p>
      )}
      {hasProof && (
        <div className="mt-gutter-md">
          {proof === undefined ? (
            <p className="font-body text-body-sm text-on-surface-variant">Loading the screenshot…</p>
          ) : proof ? (
            // eslint-disable-next-line @next/next/no-img-element -- a screenshot the patient uploaded, stored as a data URL
            <img src={proof} alt="Screenshot of the UPI payment from the patient" className="max-h-[480px] w-full rounded-sm border border-outline-variant bg-surface object-contain" />
          ) : (
            <p className="font-body text-body-sm text-error">The screenshot could not be loaded.</p>
          )}
        </div>
      )}
      {payment.method !== "razorpay" && payment.status !== "paid" && (
        <div className="mt-gutter-md flex flex-wrap gap-gutter-sm">
          <button
            type="button"
            disabled={busy}
            onClick={() => verdict("received")}
            className="inline-flex items-center gap-1.5 rounded-sm bg-primary px-gutter-md py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50"
          >
            <Icon name="check_circle" className="text-title-md" />
            Mark payment received
          </button>
          {payment.status === "to-verify" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => verdict("not-received")}
              className="rounded-sm border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50"
            >
              Not received, ask again
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** Everything about one booking, opened from the eye button on its row. */
function BookingDetailsDialog({ booking, onClose, onPayment }: { booking: CalendarAppointment; onClose: () => void; onPayment: (p: PaymentView) => void }) {
  const dateFormat = useDateFormat();
  const rows: { label: string; value: ReactNode }[] = [
    { label: "Date and time", value: `${dayLabelLong(booking.date, dateFormat)}, ${formatTime12(booking.time)} · ${booking.durationMin} min` },
    { label: "Doctor", value: booking.doctorName },
    { label: "Location", value: booking.locationId === ONLINE ? "Online (video and phone)" : booking.locationName },
    { label: "Visit type", value: booking.typeName ?? "Visit" },
    { label: "Mode", value: <ModeBadge mode={booking.mode} /> },
    { label: "Booked", value: sourceLabel[booking.source] },
    { label: "Phone", value: booking.patientPhone || "Not given" },
    { label: "Email", value: booking.patientEmail || "Not given" },
    { label: "Reason for visit", value: booking.note || "None given" },
  ];
  const s = statusMeta[booking.status];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 sm:items-center sm:p-gutter-md">
      <div role="dialog" aria-modal="true" aria-labelledby="bd-title" className="saas-shadow max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-xl border border-outline-variant bg-surface p-gutter-xl sm:rounded-xl">
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="min-w-0">
            <h2 id="bd-title" className="font-headline text-headline-md text-on-surface">{booking.patientName}</h2>
            <div className="mt-2">
              <Badge tone={s.tone}>{s.label}</Badge>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-surface-container-low text-on-surface hover:bg-surface-container">
            <Icon name="close" className="text-title-md" />
          </button>
        </div>
        <dl className="mt-gutter-lg flex flex-col divide-y divide-outline-variant">
          {rows.map((r) => (
            <div key={r.label} className="grid grid-cols-[9rem_1fr] gap-gutter-md py-gutter-sm">
              <dt className="font-label text-label-lg text-on-surface-variant">{r.label}</dt>
              <dd className="min-w-0 break-words font-body text-body-md text-on-surface">{r.value}</dd>
            </div>
          ))}
        </dl>
        {booking.payment && <PaymentPanel visitId={booking.id} initial={booking.payment} onChange={onPayment} />}
        <div className="mt-gutter-lg flex flex-wrap justify-end gap-gutter-sm">
          {booking.patientId && (
            <Link href={`/patients/${booking.patientId}`} className="inline-flex items-center gap-1.5 rounded-sm border border-outline-variant px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
              <Icon name="person" className="text-title-md" />
              Open patient record
            </Link>
          )}
          <button type="button" onClick={onClose} className="rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CalendarTab() {
  const dateFormat = useDateFormat();
  const outlet = useCurrentOutlet();
  // The week shown. Null means "this week", so the first load does not need to know today's date.
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [doctorFilter, setDoctorFilter] = useState("all");
  const [dialog, setDialog] = useState(false);
  const toast = useToast();
  // Bookings added from the New booking dialog, and status changes made on this screen.
  const [added, setAdded] = useState<CalendarAppointment[]>([]);
  const [statusNow, setStatusNow] = useState<Record<string, BookingStatus>>({});
  const [deciding, setDeciding] = useState<string | null>(null);
  const [viewing, setViewing] = useState<CalendarAppointment | null>(null);
  // Online payment checks made on this screen, so the calendar rows match.
  const [paymentNow, setPaymentNow] = useState<Record<string, PaymentView>>({});

  const url = pickedDay ? `${ENDPOINT}?date=${pickedDay}` : ENDPOINT;
  const api = useApi<CalendarData>(url, 15_000);
  const data = api.data;

  if (!data) {
    if (api.error) {
      return (
        <Card>
          <div className="flex flex-col items-start gap-gutter-sm p-gutter-lg">
            <p className="font-body text-body-md text-on-surface">{api.error}</p>
            <button type="button" onClick={() => void api.reload()} className="rounded-sm border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
              Try again
            </button>
          </div>
        </Card>
      );
    }
    return (
      <div className="flex flex-col gap-gutter-lg">
        <Skeleton className="h-16 rounded-lg" />
        <Skeleton className="h-24 rounded-lg" />
        <Skeleton className="h-96 rounded-lg" />
      </div>
    );
  }

  const day = pickedDay ?? data.today;
  const week = Array.from({ length: 7 }, (_, i) => addDaysISO(data.from, i));
  const outletDoctors = data.doctors.filter((d) => d.outletIds.includes(outlet.id));
  const doctorId = doctorFilter === "all" || outletDoctors.some((d) => d.id === doctorFilter) ? doctorFilter : "all";

  // Every appointment in the shown week, with this screen's status changes applied.
  const all = [...data.appointments, ...added]
    .filter((b) => b.date >= data.from && b.date <= data.to)
    .map((b) => {
      const status = statusNow[b.id] ?? b.status;
      const payment = paymentNow[b.id] ?? b.payment;
      return status === b.status && payment === b.payment ? b : { ...b, status, payment };
    });

  // This outlet's visits, plus online visits by doctors who work here.
  const inScope = all.filter(
    (b) =>
      (b.locationId === outlet.id || (b.locationId === ONLINE && outletDoctors.some((d) => d.id === b.doctorId))) &&
      (doctorId === "all" || b.doctorId === doctorId),
  );

  const dayItems = inScope.filter((b) => b.date === day).sort((a, b) => a.time.localeCompare(b.time));
  const active = dayItems.filter((b) => b.status !== "cancelled");
  const online = active.filter((b) => b.mode !== "in-clinic").length;
  const pending = active.filter((b) => b.status === "pending").length;

  const setStatus = (id: string, status: BookingStatus, message: string) => {
    setStatusNow((s) => ({ ...s, [id]: status }));
    toast.success(message);
  };

  // Approve and Decline are saved on the server. A visit paid online can only be approved once its payment is received.
  const decide = async (b: CalendarAppointment, action: "approve" | "decline") => {
    setDeciding(b.id);
    try {
      const res = await fetch(`/api/appointments/${b.id}/approval`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
        cache: "no-store",
      });
      const body = (await res.json().catch(() => null)) as { status?: "CONFIRMED" | "CANCELLED"; paidOnline?: boolean; error?: string } | null;
      if (!res.ok || !body?.status) {
        toast.error(body?.error ?? "Could not save. Try again.");
        return;
      }
      if (body.status === "CONFIRMED") {
        setStatusNow((s) => ({ ...s, [b.id]: "confirmed" }));
        toast.success(`Approved ${b.patientName}'s booking. A confirmation email is sent once messaging is connected.`);
      } else {
        setStatusNow((s) => ({ ...s, [b.id]: "cancelled" }));
        toast.success(`Declined ${b.patientName}'s request.${body.paidOnline ? " They paid online, so check whether a refund is due." : ""}`);
      }
    } catch {
      toast.error("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setDeciding(null);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface p-gutter-md lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button type="button" aria-label="Previous week" onClick={() => setPickedDay(addDaysISO(day, -7))} className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-outline-variant hover:bg-surface-container-low">
            <Icon name="chevron_left" className="text-title-lg" />
          </button>
          <button type="button" onClick={() => setPickedDay(null)} className="rounded-sm border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
            Today
          </button>
          <button type="button" aria-label="Next week" onClick={() => setPickedDay(addDaysISO(day, 7))} className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-outline-variant hover:bg-surface-container-low">
            <Icon name="chevron_right" className="text-title-lg" />
          </button>
          <select
            aria-label="Doctor"
            value={doctorId}
            onChange={(e) => setDoctorFilter(e.target.value)}
            className="rounded-sm border border-outline bg-surface px-gutter-md py-2 font-body text-body-md text-on-surface focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20"
          >
            <option value="all">All doctors</option>
            {outletDoctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-gutter-sm">
          <Link href="/queue" className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm border border-outline-variant bg-surface px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
            <Icon name="directions_walk" className="text-title-md" />
            Add walk-in
          </Link>
          <button type="button" onClick={() => setDialog(true)} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm bg-primary px-gutter-md py-2 font-label text-label-lg text-on-primary hover:bg-primary-hover">
            <Icon name="add" className="text-title-md" />
            New booking
          </button>
        </div>
      </div>

      {/* Week strip */}
      <div role="group" aria-label="Choose a day" className="grid grid-cols-7 gap-1 sm:gap-gutter-sm">
        {week.map((d) => {
          const count = inScope.filter((b) => b.date === d && b.status !== "cancelled").length;
          const selected = d === day;
          const isToday = d === data.today;
          const open = outlet.openDays.includes(weekdayOf(d));
          return (
            <button
              key={d}
              type="button"
              aria-pressed={selected}
              onClick={() => setPickedDay(d)}
              className={`flex flex-col items-center rounded-md border px-1 py-gutter-sm transition-colors duration-state-change ${
                selected ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface text-on-surface hover:border-outline"
              }`}
            >
              <span className={`font-label text-label-sm uppercase ${selected ? "text-soft-mint" : "text-on-surface-variant"}`}>
                {new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })}
              </span>
              <span className="font-title text-title-lg tabular-nums">{Number(d.slice(8, 10))}</span>
              <span className={`font-label text-label-sm ${selected ? "text-soft-mint" : open ? "text-on-surface-variant" : "text-outline"}`}>
                {count ? `${count} booked` : open ? (isToday ? "Today" : "Free") : "Closed"}
              </span>
            </button>
          );
        })}
      </div>

      {api.error && (
        <p role="alert" className="font-body text-body-sm text-error">
          {api.error === OFFLINE_MESSAGE ? api.error : `Could not refresh the calendar: ${api.error}`}
        </p>
      )}

      <Card>
        <CardHeader
          title={dayLabelLong(day, dateFormat)}
          action={
            <div className="hidden flex-wrap items-center gap-gutter-sm sm:flex">
              <Badge tone="neutral">{active.length} booked</Badge>
              <Badge tone="info">{online} online</Badge>
              {pending > 0 && <Badge tone="warning">{pending} need approval</Badge>}
            </div>
          }
        />
        {dayItems.length === 0 ? (
          <div className="flex flex-col items-center gap-gutter-sm px-gutter-lg py-gutter-xl text-center">
            <Icon name="event_available" className="text-headline-md text-on-surface-variant" />
            <p className="font-title text-title-md text-on-surface">No bookings on this day</p>
            <p className="max-w-md font-body text-body-md text-on-surface-variant">
              {outlet.openDays.includes(weekdayOf(day))
                ? "Share your booking page so patients can book free slots online, or add a booking for a patient."
                : `${outlet.branch} is closed on this day. Online visits still show here if a doctor has online hours.`}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-outline-variant">
            {dayItems.map((b) => {
              const s = statusMeta[b.status];
              return (
                <li key={b.id} className={`flex flex-col gap-gutter-sm px-gutter-lg py-gutter-md md:flex-row md:items-center ${b.status === "cancelled" ? "opacity-60" : ""}`}>
                  <div className="w-24 shrink-0">
                    <p className="font-title text-title-md tabular-nums text-on-surface">{formatTime12(b.time)}</p>
                    <p className="font-body text-body-sm text-on-surface-variant">{b.durationMin} min</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-label text-label-lg text-on-surface">
                      {b.patientId ? (
                        <Link href={`/patients/${b.patientId}`} className="hover:text-primary hover:underline">
                          {b.patientName}
                        </Link>
                      ) : (
                        <>
                          {b.patientName} <span className="font-body text-body-sm font-normal text-on-surface-variant">· new patient</span>
                        </>
                      )}
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {b.typeName ?? "Visit"} · {b.doctorName} · {b.locationId === ONLINE ? "Online" : b.locationName}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <ModeBadge mode={b.mode} />
                      <span className="font-body text-body-sm text-on-surface-variant">{sourceLabel[b.source]}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-gutter-sm md:justify-end">
                    <button type="button" aria-label={`View booking for ${b.patientName}`} title="View details" onClick={() => setViewing(b)} className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-outline-variant text-on-surface hover:bg-surface-container-low">
                      <Icon name="visibility" className="text-title-md" />
                    </button>
                    <Badge tone={s.tone}>{s.label}</Badge>
                    {b.payment && <Badge tone={PAYMENT_TONE[b.payment.status]}>{PAYMENT_LABEL[b.payment.status]}</Badge>}
                    {b.status === "pending" && (
                      <>
                        {b.payment && b.payment.status !== "paid" && (
                          <span className="font-body text-body-sm text-on-surface-variant">{b.payment.status === "awaiting" ? "Waiting for payment" : "Check payment first"}</span>
                        )}
                        <button
                          type="button"
                          disabled={deciding !== null || (b.payment !== null && b.payment.status !== "paid")}
                          onClick={() => decide(b, "approve")}
                          className="rounded-sm bg-primary px-gutter-md py-1.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-50"
                        >
                          {deciding === b.id ? "Saving…" : "Approve"}
                        </button>
                        <button type="button" disabled={deciding !== null} onClick={() => decide(b, "decline")} className="rounded-sm border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low disabled:opacity-50">
                          Decline
                        </button>
                      </>
                    )}
                    {b.status === "confirmed" && b.date === data.today && (
                      <>
                        <button type="button" onClick={() => setStatus(b.id, "checked-in", `${b.patientName} checked in${b.mode === "in-clinic" ? " and added to the queue" : ""}.`)} className="rounded-sm bg-primary px-gutter-md py-1.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
                          {b.mode === "in-clinic" ? "Check in" : "Start visit"}
                        </button>
                        <button type="button" onClick={() => setStatus(b.id, "no-show", `Marked ${b.patientName} as a no-show.`)} className="rounded-sm border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                          No-show
                        </button>
                      </>
                    )}
                    {b.status === "checked-in" && b.patientId && (
                      <Link href={`/patients/${b.patientId}`} className="rounded-sm border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                        Open record
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="flex items-center gap-2 border-t border-outline-variant px-gutter-lg py-gutter-md font-body text-body-sm text-on-surface-variant">
          <Icon name="directions_walk" className="text-title-md" />
          Walk-ins don&apos;t book a slot. They join the live queue directly.
        </p>
      </Card>

      {viewing && <BookingDetailsDialog booking={viewing} onClose={() => setViewing(null)} onPayment={(p) => setPaymentNow((m) => ({ ...m, [viewing.id]: p }))} />}

      {dialog && (
        <NewBookingDialog
          doctorIds={outlet.doctorIds}
          taken={all.map(asBooking)}
          onClose={() => setDialog(false)}
          onBook={(b) => {
            // Sample booking types only: this screen does not save new bookings yet.
            setAdded((l) => [
              ...l,
              {
                id: b.id,
                date: b.date,
                time: b.time,
                durationMin: b.durationMin,
                doctorId: b.doctorId,
                doctorName: doctorName(b.doctorId),
                locationId: b.locationId,
                locationName: b.locationId === ONLINE ? "Online" : locationName(b.locationId),
                mode: b.mode,
                typeName: bookingTypes.find((t) => t.id === b.typeId)?.name ?? null,
                patientId: null,
                patientName: b.patientName,
                patientPhone: "",
                patientEmail: b.patientEmail,
                source: b.source,
                status: b.status,
                note: null,
                payment: null,
              },
            ]);
            setPickedDay(b.date);
            setDialog(false);
            toast.success(`Booked ${b.patientName} at ${formatTime12(b.time)} on ${dayLabelLong(b.date, dateFormat)}.`);
          }}
        />
      )}
    </div>
  );
}
