"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { Badge, Card, CardHeader, Icon } from "../ui";
import { useCurrentOutlet } from "../outlet-switcher";
import { ModeBadge, modeMeta, sourceLabel, statusMeta } from "@/components/booking/booking-ui";
import {
  addDaysISO,
  bookings as seedBookings,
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
  type VisitMode,
} from "@/lib/booking-data";
import { doctors, patients } from "@/lib/mock-data";

const input =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";
const label = "flex flex-col gap-1 font-label text-label-lg text-on-surface";

const mondayOf = (iso: string) => addDaysISO(iso, -((weekdayOf(iso) + 6) % 7));
const patientIdByEmail = (email: string) => patients.find((p) => p.email === email)?.id;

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

export default function CalendarTab() {
  const outlet = useCurrentOutlet();
  const [list, setList] = useState<Booking[]>(seedBookings);
  const [day, setDay] = useState(MOCK_NOW.date);
  const [doctorFilter, setDoctorFilter] = useState("all");
  const [dialog, setDialog] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const outletDoctors = doctors.filter((d) => outlet.doctorIds.includes(d.id));
  const doctorId = doctorFilter === "all" || outlet.doctorIds.includes(doctorFilter) ? doctorFilter : "all";

  // This outlet's visits, plus online visits by doctors who work here.
  const inScope = useMemo(
    () =>
      list.filter(
        (b) =>
          (b.locationId === outlet.id || (b.locationId === ONLINE && outlet.doctorIds.includes(b.doctorId))) &&
          (doctorId === "all" || b.doctorId === doctorId),
      ),
    [list, outlet, doctorId],
  );

  const weekStart = mondayOf(day);
  const week = Array.from({ length: 7 }, (_, i) => addDaysISO(weekStart, i));
  const dayItems = inScope.filter((b) => b.date === day).sort((a, b) => a.time.localeCompare(b.time));
  const active = dayItems.filter((b) => b.status !== "cancelled");
  const online = active.filter((b) => b.mode !== "in-clinic").length;
  const pending = active.filter((b) => b.status === "pending").length;

  const setStatus = (id: string, status: Booking["status"], message: string) => {
    setList((l) => l.map((b) => (b.id === id ? { ...b, status } : b)));
    setNotice(message);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface p-gutter-md lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button type="button" aria-label="Previous week" onClick={() => setDay(addDaysISO(day, -7))} className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-outline-variant hover:bg-surface-container-low">
            <Icon name="chevron_left" className="text-title-lg" />
          </button>
          <button type="button" onClick={() => setDay(MOCK_NOW.date)} className="rounded-sm border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
            Today
          </button>
          <button type="button" aria-label="Next week" onClick={() => setDay(addDaysISO(day, 7))} className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-outline-variant hover:bg-surface-container-low">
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
          const isToday = d === MOCK_NOW.date;
          const open = outlet.openDays.includes(weekdayOf(d));
          return (
            <button
              key={d}
              type="button"
              aria-pressed={selected}
              onClick={() => setDay(d)}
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

      {notice && (
        <p role="status" className="flex items-center justify-between gap-gutter-md rounded-md bg-success-container px-gutter-lg py-gutter-sm font-body text-body-md text-on-success-container">
          {notice}
          <button type="button" onClick={() => setNotice(null)} className="font-label text-label-md underline underline-offset-4">
            Dismiss
          </button>
        </p>
      )}

      <Card>
        <CardHeader
          title={dayLabelLong(day)}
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
              const type = bookingTypes.find((t) => t.id === b.typeId);
              const pid = patientIdByEmail(b.patientEmail);
              const s = statusMeta[b.status];
              return (
                <li key={b.id} className={`flex flex-col gap-gutter-sm px-gutter-lg py-gutter-md md:flex-row md:items-center ${b.status === "cancelled" ? "opacity-60" : ""}`}>
                  <div className="w-24 shrink-0">
                    <p className="font-title text-title-md tabular-nums text-on-surface">{formatTime12(b.time)}</p>
                    <p className="font-body text-body-sm text-on-surface-variant">{b.durationMin} min</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-label text-label-lg text-on-surface">
                      {pid ? (
                        <Link href={`/patients/${pid}`} className="hover:text-primary hover:underline">
                          {b.patientName}
                        </Link>
                      ) : (
                        <>
                          {b.patientName} <span className="font-body text-body-sm font-normal text-on-surface-variant">· new patient</span>
                        </>
                      )}
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {type?.name ?? "Visit"} · {doctorName(b.doctorId)} · {b.locationId === ONLINE ? "Online" : locationName(b.locationId)}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <ModeBadge mode={b.mode} />
                      <span className="font-body text-body-sm text-on-surface-variant">{sourceLabel[b.source]}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-gutter-sm md:justify-end">
                    <Badge tone={s.tone}>{s.label}</Badge>
                    {b.status === "pending" && (
                      <>
                        <button type="button" onClick={() => setStatus(b.id, "confirmed", `Approved ${b.patientName}'s booking. A confirmation email is sent once messaging is connected.`)} className="rounded-sm bg-primary px-gutter-md py-1.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
                          Approve
                        </button>
                        <button type="button" onClick={() => setStatus(b.id, "cancelled", `Declined ${b.patientName}'s request.`)} className="rounded-sm border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                          Decline
                        </button>
                      </>
                    )}
                    {b.status === "confirmed" && b.date === MOCK_NOW.date && (
                      <>
                        <button type="button" onClick={() => setStatus(b.id, "checked-in", `${b.patientName} checked in${b.mode === "in-clinic" ? " and added to the queue" : ""}.`)} className="rounded-sm bg-primary px-gutter-md py-1.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
                          {b.mode === "in-clinic" ? "Check in" : "Start visit"}
                        </button>
                        <button type="button" onClick={() => setStatus(b.id, "no-show", `Marked ${b.patientName} as a no-show.`)} className="rounded-sm border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                          No-show
                        </button>
                      </>
                    )}
                    {b.status === "checked-in" && pid && (
                      <Link href={`/patients/${pid}`} className="rounded-sm border border-outline-variant px-gutter-md py-1.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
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

      {dialog && (
        <NewBookingDialog
          doctorIds={outlet.doctorIds}
          taken={list}
          onClose={() => setDialog(false)}
          onBook={(b) => {
            setList((l) => [...l, b]);
            setDay(b.date);
            setDialog(false);
            setNotice(`Booked ${b.patientName} at ${formatTime12(b.time)} on ${dayLabelLong(b.date)}.`);
          }}
        />
      )}
    </div>
  );
}
