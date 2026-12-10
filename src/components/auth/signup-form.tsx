"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { signUpAction } from "@/lib/auth/actions";
import { SIGN_UP_FIELDS, validateSignUp, type AuthField } from "@/lib/auth/validation";
import { DEFAULT_COUNTRY, phoneError } from "@/lib/phone";
import { PhoneField } from "@/components/onboarding/ui";
import { useToast } from "@/components/toast";
import { AuthShell, FieldError, authSubmitButton, fieldLabel, inputClass, type AuthAudience } from "./auth-shell";
import { PasswordStrength, generateStrongPassword } from "./password-strength";
import MethodToggle, { type AuthMethod } from "./method-toggle";
import AuthTransition from "./auth-transition";
import GoogleButton, { OrDivider } from "./google-button";
import { useHydrated } from "./use-hydrated";

const roles = ["Clinic owner / lead doctor", "Doctor", "Receptionist", "Clinic administrator"];

const audiences: { id: AuthAudience; title: string; desc: string; icon: string }[] = [
  { id: "clinic", title: "Clinic team", desc: "Set up a clinic workspace", icon: "stethoscope" },
  { id: "patient", title: "Patient", desc: "Your health record and appointments", icon: "person" },
];

/** Reads ?as=patient so the "Create a patient account" link opens with the patient option selected. */
export function SignupFromQuery() {
  const params = useSearchParams();
  const initial: AuthAudience = params.get("as") === "patient" ? "patient" : "clinic";
  return <SignupForm key={initial} initialAudience={initial} />;
}

type Values = { firstName: string; lastName: string; email: string; organisation: string; role: string; password: string; terms: boolean };

const emptyValues: Values = { firstName: "", lastName: "", email: "", organisation: "", role: "", password: "", terms: false };

export default function SignupForm({ initialAudience = "clinic" }: { initialAudience?: AuthAudience }) {
  const [audience, setAudience] = useState<AuthAudience>(initialAudience);
  const [showPassword, setShowPassword] = useState(false);
  // Everything is controlled so typed details survive a failed attempt, when React resets the form.
  const [values, setValues] = useState<Values>(emptyValues);
  // A field shows its problem only after the person has left it or tried to submit.
  const [touched, setTouched] = useState<Partial<Record<AuthField, boolean>>>({});
  const [state, formAction, pending] = useActionState(signUpAction, null);
  const hydrated = useHydrated();
  const toast = useToast();
  const isClinic = audience === "clinic";
  // Email or phone, for patients and clinic staff alike.
  const [method, setMethod] = useState<AuthMethod>("email");
  const [phoneCountry, setPhoneCountry] = useState<string>(DEFAULT_COUNTRY);
  const [phoneNational, setPhoneNational] = useState("");
  const usePhone = method === "phone";

  // The result of a sign-up attempt is shown as a toast.
  useEffect(() => {
    if (state?.error) toast.error(state.error);
  }, [state, toast]);
  useEffect(() => {
    if (state?.message) toast.success(state.message);
  }, [state, toast]);

  const live = validateSignUp({ ...values, audience, method: usePhone ? "phone" : "email", phoneProblem: usePhone ? phoneError(phoneCountry, phoneNational) : undefined });
  // Problems found by the server (for example, an email that already exists) show until the next attempt.
  const errorFor = (key: AuthField): string | undefined => (touched[key] ? live[key] : undefined) ?? state?.fieldErrors?.[key];

  const touch = (key: AuthField) => setTouched((t) => ({ ...t, [key]: true }));
  const bindText = (key: "firstName" | "lastName" | "email" | "organisation" | "role") => ({
    name: key,
    value: values[key],
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setValues((v) => ({ ...v, [key]: e.target.value })),
    onBlur: () => touch(key),
    "aria-invalid": errorFor(key) ? true : undefined,
    "aria-describedby": errorFor(key) ? `su-${key}-error` : undefined,
  });

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    const fields = SIGN_UP_FIELDS.filter(
      (k) => (isClinic || (k !== "organisation" && k !== "role")) && (usePhone ? k !== "email" : k !== "phone"),
    );
    setTouched(Object.fromEntries(fields.map((k) => [k, true])));
    const first = fields.find((k) => live[k]);
    if (first) {
      // Stop the submit and send focus to the first field that needs fixing.
      e.preventDefault();
      if (first === "phone") document.getElementById("signup-phone")?.focus();
      else (e.currentTarget.elements.namedItem(first) as HTMLElement | null)?.focus();
    }
  };

  const passwordMessage = errorFor("password");
  const termsMessage = errorFor("terms");

  return (
    <AuthShell
      title={isClinic ? "Create your clinic workspace" : "Create your patient account"}
      subtitle={
        isClinic
          ? "Set up your clinic in a few minutes. You can add doctors and staff later."
          : "Keep your health records and appointments in one place. Your clinic can link them to your account."
      }
      footer={
        <div className="flex flex-col gap-gutter-sm">
          <p>
            Already have an account?{" "}
            <Link href="/login" className="font-label text-label-lg text-primary underline underline-offset-4">
              Sign in
            </Link>
          </p>
          {isClinic && <p className="font-body text-body-sm">Are you a patient? Create a patient account instead, using the option above.</p>}
        </div>
      }
    >
      <GoogleButton audience={audience} intent="signup" label="Sign up with Google" />
      <div className="my-gutter-lg"><OrDivider /></div>
      <form action={formAction} onSubmit={onSubmit} noValidate className="flex flex-col gap-gutter-lg">
        <input type="hidden" name="audience" value={audience} />
        <input type="hidden" name="method" value={usePhone ? "phone" : "email"} />
        {usePhone && (
          <>
            <input type="hidden" name="phoneCountry" value={phoneCountry} />
            <input type="hidden" name="phone" value={phoneNational} />
          </>
        )}

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 font-label text-label-lg text-on-surface">I am creating this account as</legend>
          <div className="grid grid-cols-2 gap-gutter-sm">
            {audiences.map((a) => {
              const selected = audience === a.id;
              return (
                <label
                  key={a.id}
                  className={`relative flex cursor-pointer flex-col gap-1 rounded-md border p-gutter-md transition-colors duration-state-change focus-within:ring-[3px] focus-within:ring-emerald/30 ${
                    selected ? "border-primary bg-soft-mint" : "border-outline-variant bg-surface hover:border-outline"
                  }`}
                >
                  <input type="radio" name="audience-choice" value={a.id} checked={selected} onChange={() => setAudience(a.id)} className="sr-only" />
                  <span className="flex items-center justify-between">
                    <span className={`material-symbols-outlined text-title-lg ${selected ? "text-primary" : "text-on-surface-variant"}`} aria-hidden="true">
                      {a.icon}
                    </span>
                    <span className={`flex h-4 w-4 items-center justify-center rounded-full border-2 ${selected ? "border-primary" : "border-outline"}`} aria-hidden="true">
                      {selected && <span className="h-2 w-2 rounded-full bg-primary" />}
                    </span>
                  </span>
                  <span className="font-label text-label-lg text-on-surface">{a.title}</span>
                  <span className="font-body text-body-sm text-on-surface-variant">{a.desc}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label className={fieldLabel}>
              First name
              <input type="text" autoComplete="given-name" placeholder="e.g. Maya" className={inputClass(!!errorFor("firstName"))} {...bindText("firstName")} />
            </label>
            <FieldError id="su-firstName-error" message={errorFor("firstName")} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className={fieldLabel}>
              Last name
              <input type="text" autoComplete="family-name" placeholder="e.g. Sharma" className={inputClass(!!errorFor("lastName"))} {...bindText("lastName")} />
            </label>
            <FieldError id="su-lastName-error" message={errorFor("lastName")} />
          </div>
        </div>

        <MethodToggle value={method} onChange={setMethod} label="Create with" />

        {usePhone ? (
          <PhoneField
            id="signup-phone"
            label="Mobile number"
            country={phoneCountry}
            national={phoneNational}
            onCountry={setPhoneCountry}
            onNational={(value) => {
              setPhoneNational(value);
              touch("phone");
            }}
            error={errorFor("phone")}
          />
        ) : (
        <div className="flex flex-col gap-1.5">
          <label className={fieldLabel}>
            {isClinic ? "Work email" : "Email"}
            <input
              type="email"
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              placeholder={isClinic ? "you@clinic.com" : "you@example.com"}
              className={inputClass(!!errorFor("email"))}
              {...bindText("email")}
            />
          </label>
          <FieldError id="su-email-error" message={errorFor("email")} />
        </div>
        )}

        {isClinic && (
          <>
            <div className="flex flex-col gap-1.5">
              <label className={fieldLabel}>
                Clinic or hospital name
                <input type="text" autoComplete="organization" placeholder="e.g. Sanjeevani Clinic" className={inputClass(!!errorFor("organisation"))} {...bindText("organisation")} />
              </label>
              <FieldError id="su-organisation-error" message={errorFor("organisation")} />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className={fieldLabel}>
                Your role
                <select className={inputClass(!!errorFor("role"))} {...bindText("role")}>
                  <option value="" disabled>
                    Select your role
                  </option>
                  {roles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              <FieldError id="su-role-error" message={errorFor("role")} />
            </div>
          </>
        )}

        <div className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-1.5">
            <label className={fieldLabel}>
              Password
              <span className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="new-password"
                  placeholder="Create a password"
                  value={values.password}
                  onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))}
                  onBlur={() => touch("password")}
                  aria-invalid={passwordMessage ? true : undefined}
                  aria-describedby={passwordMessage ? "su-password-error" : "su-password-rules"}
                  className={inputClass(!!passwordMessage, "pr-12")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-on-surface-variant hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    {showPassword ? "visibility_off" : "visibility"}
                  </span>
                </button>
              </span>
            </label>
            <FieldError id="su-password-error" message={passwordMessage} />
          </div>

          <div id="su-password-rules" className="flex flex-col gap-gutter-md">
            <PasswordStrength value={values.password} />
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  setValues((v) => ({ ...v, password: generateStrongPassword() }));
                  setShowPassword(true);
                }}
                className="inline-flex items-center gap-2 font-label text-label-lg text-primary underline underline-offset-4 hover:text-primary-hover"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">auto_awesome</span>
                Suggest a strong password
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
            <input
              type="checkbox"
              name="terms"
              checked={values.terms}
              onChange={(e) => setValues((v) => ({ ...v, terms: e.target.checked }))}
              onBlur={() => touch("terms")}
              aria-invalid={termsMessage ? true : undefined}
              aria-describedby={termsMessage ? "su-terms-error" : undefined}
              className="mt-1 h-4 w-4 rounded-sm border-outline text-primary focus:ring-[3px] focus:ring-emerald/20"
            />
            <span>
              I agree to the{" "}
              <Link href="/terms" className="text-primary underline underline-offset-4">Terms of Service</Link> and{" "}
              <Link href="/privacy" className="text-primary underline underline-offset-4">Privacy Policy</Link>.
            </span>
          </label>
          <FieldError id="su-terms-error" message={termsMessage} />
        </div>

        <button type="submit" disabled={pending || !hydrated} className={authSubmitButton}>
          {isClinic ? "Create clinic account" : "Create patient account"}
        </button>
      </form>
      {pending && (
        <AuthTransition
          title={isClinic ? "Creating your workspace" : "Creating your account"}
          detail={isClinic ? "Setting up your account. Next, you'll set up your clinic." : "Setting up your account. Next, you'll add your health details."}
        />
      )}
    </AuthShell>
  );
}
