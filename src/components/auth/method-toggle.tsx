"use client";

export type AuthMethod = "email" | "phone";

/** Lets a patient choose whether to use an email address or a phone number. */
export default function MethodToggle({ value, onChange, label }: { value: AuthMethod; onChange: (m: AuthMethod) => void; label: string }) {
  const options = [
    { id: "email", label: "Email", icon: "mail" },
    { id: "phone", label: "Phone number", icon: "call" },
  ] as const;
  return (
    <div className="grid grid-cols-2 gap-1 rounded-md bg-surface-container-low p-1" role="group" aria-label={label}>
      {options.map((o) => {
        const selected = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(o.id)}
            className={`flex items-center justify-center gap-2 rounded-sm px-3 py-2 font-label text-label-lg transition-colors duration-state-change ${
              selected ? "bg-surface text-on-surface shadow-sm" : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {o.icon}
            </span>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
