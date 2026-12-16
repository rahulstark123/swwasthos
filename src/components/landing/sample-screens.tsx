import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Small drawn app screens with sample data. They are illustrations, not screenshots, so each place that shows them says "Sample screen". */

const soft = "text-cobalt-950/60";

function Screen({ title, meta, children }: { title: string; meta: string; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col p-5">
      <div className="flex items-baseline justify-between gap-3 border-b border-cobalt-950/10 pb-3">
        <span className="text-sm font-semibold">{title}</span>
        <span className={cn("font-mono text-[0.65rem] uppercase tracking-wider", soft)}>{meta}</span>
      </div>
      <div className="flex-1 pt-4">{children}</div>
    </div>
  );
}

/** A label on the left, a short value on the right. `mark` highlights the value. */
function Rows({ rows }: { rows: { label: string; value: string; mark?: boolean }[] }) {
  return (
    <ul className="divide-y divide-cobalt-950/10 text-sm">
      {rows.map((row) => (
        <li key={row.label} className="flex items-center justify-between gap-3 py-2.5">
          <span className="font-medium">{row.label}</span>
          <span className={cn("shrink-0 text-xs", row.mark ? "rounded-full bg-sand-200 px-2 py-0.5 font-medium text-sand-700" : soft)}>{row.value}</span>
        </li>
      ))}
    </ul>
  );
}

function Medicine({ name, dose, note }: { name: string; dose: string; note: string }) {
  return (
    <li className="rounded-md bg-cobalt-50 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{name}</span>
        <span className="shrink-0 font-mono text-xs text-cobalt-700">{dose}</span>
      </div>
      <p className={cn("mt-1 text-xs", soft)}>{note}</p>
    </li>
  );
}

const TAKEN_SLOTS = new Set([1, 2, 5, 8]);

const SCREENS = {
  queue: () => (
    <Screen title="OPD queue" meta="Room 2">
      <p className={cn("text-xs", soft)}>Now serving</p>
      <p className="font-display text-7xl leading-none text-cobalt-700">12</p>
      <div className="mt-5">
        <Rows
          rows={[
            { label: "Token 13", value: "Next", mark: true },
            { label: "Token 14", value: "Waiting" },
            { label: "Token 15", value: "Waiting" },
            { label: "Token 16", value: "Booked online" },
          ]}
        />
      </div>
    </Screen>
  ),
  prescription: () => (
    <Screen title="Prescription" meta="Token 12">
      <p className="font-display text-5xl leading-none text-cobalt-700">Rx</p>
      <ul className="mt-5 space-y-2">
        <Medicine name="Telmisartan 40 mg" dose="1-0-0" note="After breakfast, 30 days" />
        <Medicine name="Paracetamol 650 mg" dose="SOS" note="Only if there is fever" />
      </ul>
      <p className="mt-4 text-sm">
        <span className="font-semibold">Review</span> <span className={soft}>in 4 weeks</span>
      </p>
      <p className="mt-4 flex items-center gap-2 text-sm font-medium">
        <Check className="size-4 text-cobalt-700" /> Signed by the doctor
      </p>
    </Screen>
  ),
  bookings: () => (
    <Screen title="Book a visit" meta="Tuesday">
      <div className="grid grid-cols-5 gap-1.5 text-center">
        {["Mon", "Tue", "Wed", "Thu", "Fri"].map((day, index) => (
          <span key={day} className={cn("rounded-md py-2 text-xs", index === 1 ? "bg-cobalt-700 text-white" : "bg-cobalt-50")}>
            {day}
            <span className="mt-0.5 block font-display text-xl leading-none">{12 + index}</span>
          </span>
        ))}
      </div>
      <p className={cn("mt-5 text-xs", soft)}>Morning</p>
      <div className="mt-2 grid grid-cols-3 gap-2 text-center font-mono text-xs">
        {["9:00", "9:15", "9:30", "9:45", "10:00", "10:15", "10:30", "10:45", "11:00"].map((time, index) => (
          <span
            key={time}
            className={cn(
              "rounded-md border py-2",
              index === 4
                ? "border-sand-400 bg-sand-400 font-semibold"
                : TAKEN_SLOTS.has(index)
                  ? "border-dashed border-cobalt-950/25 text-cobalt-950/45 line-through"
                  : "border-cobalt-950/20",
            )}
          >
            {time}
          </span>
        ))}
      </div>
      <p className="mt-5 text-sm">
        <span className="font-semibold">10:00</span> <span className={soft}>in Room 2</span>
      </p>
    </Screen>
  ),
  bill: () => (
    <Screen title="Invoice" meta="Token 12">
      <ul className="space-y-3 text-sm">
        {[
          ["Consultation", "₹500"],
          ["Dressing", "₹250"],
          ["Injection", "₹150"],
        ].map(([item, price]) => (
          <li key={item} className="flex justify-between">
            <span>{item}</span>
            <span className="font-mono">{price}</span>
          </li>
        ))}
      </ul>
      <div className="mt-5 border-t border-dashed border-cobalt-950/30 pt-4">
        <p className={cn("text-xs", soft)}>Total</p>
        <p className="font-display text-5xl leading-tight text-cobalt-700">₹900</p>
      </div>
      <p className="mt-4 flex items-center gap-2 rounded-md bg-cobalt-50 px-3 py-2.5 text-sm font-medium">
        <Check className="size-4 text-cobalt-700" /> Paid by UPI
      </p>
    </Screen>
  ),
  gp: () => (
    <Screen title="Viral fever" meta="Template">
      <ul className="space-y-2">
        <Medicine name="Paracetamol 650 mg" dose="SOS" note="Fever above 100°F" />
        <Medicine name="Pantoprazole 40 mg" dose="1-0-0" note="Before breakfast" />
      </ul>
      <p className={cn("mt-6 text-xs", soft)}>Review in</p>
      <p className="font-display text-5xl leading-tight text-cobalt-700">3 days</p>
      <p className={cn("text-sm", soft)}>if the fever persists</p>
    </Screen>
  ),
  dental: () => (
    <Screen title="Root canal" meta="Tooth 46">
      <p className={cn("text-xs", soft)}>Sitting</p>
      <p className="font-display text-6xl leading-none text-cobalt-700">
        2<span className="text-3xl text-cobalt-950/50"> of 3</span>
      </p>
      <div className="mt-4 grid grid-cols-3 gap-1.5">
        {["bg-cobalt-700", "bg-cobalt-700", "bg-cobalt-950/15"].map((tone, index) => (
          <span key={index} className={cn("h-1.5 rounded-full", tone)} />
        ))}
      </div>
      <div className="mt-5">
        <Rows
          rows={[
            { label: "Access and BMP", value: "₹1,500 paid" },
            { label: "Obturation", value: "₹2,000 due", mark: true },
            { label: "Crown", value: "Next visit" },
          ]}
        />
      </div>
    </Screen>
  ),
  derm: () => (
    <Screen title="Acne care" meta="Routine">
      {[
        { time: "Morning", steps: ["Gentle cleanser", "SPF 50 sunscreen"], tone: "bg-sand-200" },
        { time: "Night", steps: ["Gentle cleanser", "Adapalene 0.1% gel"], tone: "bg-cobalt-50" },
      ].map((part) => (
        <div key={part.time} className={cn("mb-3 rounded-md p-4", part.tone)}>
          <p className="font-display text-2xl leading-none">{part.time}</p>
          <ol className="mt-3 space-y-1.5 text-sm">
            {part.steps.map((step, index) => (
              <li key={step} className="flex gap-2">
                <span className="font-mono text-xs leading-5 text-cobalt-950/70">{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      ))}
      <p className="text-sm">
        <span className="font-semibold">Skin review</span> <span className={soft}>in 4 weeks</span>
      </p>
    </Screen>
  ),
  poly: () => (
    <Screen title="Today by doctor" meta="Closing">
      <p className={cn("text-xs", soft)}>Collected today</p>
      <p className="font-display text-5xl leading-tight text-cobalt-700">₹18,500</p>
      <ul className="mt-5 space-y-5">
        {[
          { name: "General", patients: 16, amount: "₹11,200", width: "61%" },
          { name: "Dermatology", patients: 12, amount: "₹7,300", width: "39%" },
        ].map((row) => (
          <li key={row.name} className="text-sm">
            <div className="flex justify-between">
              <span className="font-medium">{row.name}</span>
              <span className="font-mono">{row.amount}</span>
            </div>
            <span className="mt-2 block h-2 rounded-full bg-cobalt-50">
              <span className="block h-full rounded-full bg-cobalt-700" style={{ width: row.width }} />
            </span>
            <span className={cn("mt-1.5 block text-xs", soft)}>{row.patients} patients</span>
          </li>
        ))}
      </ul>
    </Screen>
  ),
} satisfies Record<string, () => ReactNode>;

export type ScreenId = keyof typeof SCREENS;

export function SampleScreen({ id, className }: { id: ScreenId; className?: string }) {
  const Visual = SCREENS[id];
  return (
    <div aria-hidden="true" className={cn("overflow-hidden bg-white text-cobalt-950", className)}>
      <Visual />
    </div>
  );
}
