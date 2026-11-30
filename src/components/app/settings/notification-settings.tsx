"use client";

import { useState } from "react";
import { Field, input, Notice, Section, Toggle } from "./settings-ui";

type Channel = "email" | "sms" | "whatsapp";
const channels: { key: Channel; label: string }[] = [
  { key: "email", label: "Email" },
  { key: "sms", label: "SMS" },
  { key: "whatsapp", label: "WhatsApp" },
];

const patientEvents = [
  { key: "confirm", label: "Booking confirmed", hint: "Sent right after a booking or approval." },
  { key: "reminder", label: "Appointment reminder", hint: "Sent before the visit (timing below)." },
  { key: "followup", label: "Follow-up due", hint: "When the doctor set a follow-up date." },
  { key: "rx", label: "Prescription ready", hint: "With a secure link to the signed prescription." },
  { key: "receipt", label: "Payment receipt", hint: "After a bill is paid." },
] as const;

export default function NotificationSettings() {
  const [matrix, setMatrix] = useState<Record<string, Record<Channel, boolean>>>({
    confirm: { email: true, sms: true, whatsapp: false },
    reminder: { email: true, sms: true, whatsapp: false },
    followup: { email: true, sms: false, whatsapp: false },
    rx: { email: true, sms: false, whatsapp: false },
    receipt: { email: true, sms: false, whatsapp: false },
  });
  const [reminderTiming, setReminderTiming] = useState({ first: "24", second: "2" });
  const [team, setTeam] = useState({ newBooking: true, approval: true, cancellation: true, daily: true, weekly: false });
  const [dailyAt, setDailyAt] = useState("20:00");
  const [quiet, setQuiet] = useState({ on: true, from: "21:00", to: "08:00" });

  const flip = (event: string, ch: Channel) => setMatrix((m) => ({ ...m, [event]: { ...m[event], [ch]: !m[event][ch] } }));

  return (
    <>
      <Section title="Messages to patients" description="What patients receive automatically, and how." onSave={() => {}}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left">
            <caption className="sr-only">Patient messages by channel</caption>
            <thead className="font-label text-label-md text-on-surface-variant">
              <tr>
                <th scope="col" className="py-gutter-sm font-semibold">Message</th>
                {channels.map((c) => (
                  <th key={c.key} scope="col" className="w-24 py-gutter-sm text-center font-semibold">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {patientEvents.map((e) => (
                <tr key={e.key}>
                  <th scope="row" className="py-gutter-md pr-gutter-md text-left font-normal">
                    <span className="block font-label text-label-lg text-on-surface">{e.label}</span>
                    <span className="block font-body text-body-sm text-on-surface-variant">{e.hint}</span>
                  </th>
                  {channels.map((c) => (
                    <td key={c.key} className="py-gutter-md text-center">
                      <input
                        type="checkbox"
                        aria-label={`${e.label} by ${c.label}`}
                        checked={matrix[e.key][c.key]}
                        onChange={() => flip(e.key, c.key)}
                        className="h-5 w-5 rounded-sm border-outline text-primary focus:ring-[3px] focus:ring-emerald/20"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid grid-cols-1 gap-gutter-md xl:grid-cols-2">
          <Field label="First reminder">
            <select value={reminderTiming.first} onChange={(e) => setReminderTiming({ ...reminderTiming, first: e.target.value })} className={input}>
              {["48", "24", "12"].map((h) => (
                <option key={h} value={h}>
                  {h} hours before
                </option>
              ))}
            </select>
          </Field>
          <Field label="Second reminder">
            <select value={reminderTiming.second} onChange={(e) => setReminderTiming({ ...reminderTiming, second: e.target.value })} className={input}>
              <option value="none">Don&apos;t send</option>
              {["4", "2", "1"].map((h) => (
                <option key={h} value={h}>
                  {h} hour{h === "1" ? "" : "s"} before
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Notice>SMS and WhatsApp need a messaging provider and may cost extra per message. Nothing is sent until messaging is connected. Patients can always opt out.</Notice>
      </Section>

      <Section title="Alerts for you" description="Sent to your email and shown in the app." onSave={() => {}}>
        <Toggle checked={team.newBooking} onChange={(v) => setTeam({ ...team, newBooking: v })} label="New online booking" />
        <Toggle checked={team.approval} onChange={(v) => setTeam({ ...team, approval: v })} label="A booking needs approval" description="For services where the clinic confirms each booking." />
        <Toggle checked={team.cancellation} onChange={(v) => setTeam({ ...team, cancellation: v })} label="A patient cancels or reschedules" />
        <div className="flex flex-col gap-gutter-sm">
          <Toggle checked={team.daily} onChange={(v) => setTeam({ ...team, daily: v })} label="Daily summary" description="Patients seen, money collected and tomorrow's bookings." />
          {team.daily && (
            <Field label="Send at" className="max-w-[180px]">
              <input type="time" value={dailyAt} onChange={(e) => setDailyAt(e.target.value)} className={input} />
            </Field>
          )}
        </div>
        <Toggle checked={team.weekly} onChange={(v) => setTeam({ ...team, weekly: v })} label="Weekly report" description="Every Monday morning." />
      </Section>

      <Section title="Quiet hours" description="No reminders or follow-up messages go to patients during these hours." onSave={() => {}}>
        <Toggle checked={quiet.on} onChange={(v) => setQuiet({ ...quiet, on: v })} label="Pause patient messages at night" />
        {quiet.on && (
          <div className="flex flex-wrap items-end gap-gutter-sm">
            <Field label="From" className="w-[150px]">
              <input type="time" value={quiet.from} onChange={(e) => setQuiet({ ...quiet, from: e.target.value })} className={input} />
            </Field>
            <Field label="Until" className="w-[150px]">
              <input type="time" value={quiet.to} onChange={(e) => setQuiet({ ...quiet, to: e.target.value })} className={input} />
            </Field>
          </div>
        )}
      </Section>
    </>
  );
}
