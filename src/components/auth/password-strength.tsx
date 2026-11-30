"use client";

// Client-side only. Nothing here is stored or sent anywhere.

const LOWER = "abcdefghijkmnopqrstuvwxyz";
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const DIGIT = "23456789";
const SYMBOL = "!@#$%^&*-_=+?";

import { passwordRules } from "@/lib/auth/validation";

export { passwordRules };

export function scorePassword(p: string): 0 | 1 | 2 | 3 | 4 {
  if (!p) return 0;
  const met = passwordRules.filter((r) => r.test(p)).length;
  if (p.length < 8 || met <= 2) return 1;
  if (met === 3) return 2;
  if (met === 4 || (met === 5 && p.length < 16)) return 3;
  return 4;
}

const labels = ["", "Weak", "Fair", "Good", "Strong"] as const;
const barColors = ["", "bg-error", "bg-warning", "bg-emerald", "bg-success"] as const;
const textColors = ["", "text-error", "text-warning", "text-success", "text-success"] as const;

// Uses the browser's secure random source. Guarantees one character from each class.
export function generateStrongPassword(length = 16): string {
  const all = LOWER + UPPER + DIGIT + SYMBOL;
  const pick = (set: string) => {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return set[buf[0] % set.length];
  };
  const chars = [pick(LOWER), pick(UPPER), pick(DIGIT), pick(SYMBOL)];
  while (chars.length < length) chars.push(pick(all));
  // Fisher-Yates shuffle with secure randomness
  for (let i = chars.length - 1; i > 0; i--) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const j = buf[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export function PasswordStrength({ value }: { value: string }) {
  const score = scorePassword(value);
  return (
    <div className="flex flex-col gap-gutter-sm" aria-live="polite">
      <div className="flex items-center gap-gutter-sm" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-state-change ${
              score >= i ? barColors[score] : "bg-surface-container-high"
            }`}
          />
        ))}
      </div>
      <p className="font-label text-label-md">
        {value ? (
          <>
            Password strength:{" "}
            <span className={textColors[score]}>{labels[score]}</span>
          </>
        ) : (
          <span className="text-on-surface-variant">Password strength will appear here.</span>
        )}
      </p>
      <ul className="grid grid-cols-1 gap-1 font-body text-body-sm sm:grid-cols-2">
        {passwordRules.map((r) => {
          const ok = r.test(value);
          return (
            <li key={r.id} className={`flex items-center gap-2 ${ok ? "text-success" : "text-on-surface-variant"}`}>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {ok ? "check_circle" : "radio_button_unchecked"}
              </span>
              <span>
                {r.label}
                <span className="sr-only">{ok ? " (met)" : " (not met)"}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
