"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useEffect, useState, type ChangeEvent, type FocusEvent, type FormEvent } from "react";
import { signInAction } from "@/lib/auth/actions";
import { emailError, signInPasswordError, validateSignIn, type FieldErrors } from "@/lib/auth/validation";
import { DEFAULT_COUNTRY, phoneError } from "@/lib/phone";
import { useToast } from "@/components/toast";
import { PhoneField } from "@/components/onboarding/ui";
import MethodToggle, { type AuthMethod } from "./method-toggle";
import { AuthShell, FieldError, authSubmitButton, fieldLabel, inputClass, type AuthAudience } from "./auth-shell";
import AuthTransition from "./auth-transition";
import GoogleButton, { OrDivider } from "./google-button";
import { useHydrated } from "./use-hydrated";

const audiences: { id: AuthAudience; title: string; desc: string; icon: string }[] = [
  { id: "clinic", title: "Clinic team", desc: "Doctors, receptionists and admins", icon: "stethoscope" },
  { id: "patient", title: "Patient", desc: "Appointments, prescriptions and bills", icon: "person" },
];

/** Reads ?as=patient so links from the landing page open with the right choice selected. */
export function LoginFromQuery() {
  const params = useSearchParams();
  const initial: AuthAudience = params.get("as") === "patient" ? "patient" : "clinic";
  // key remounts the form if the query changes while on the page
  return <LoginForm key={initial} initialAudience={initial} urlError={params.get("error")} />;
}

const URL_ERRORS: Record<string, string> = {
  confirm: "That confirmation link has expired or was already used. Sign in, or ask for a new link by signing up again.",
  "no-clinic": "No clinic is linked to this Google account. Create a clinic account, or ask your clinic for an invite.",
};

export default function LoginForm({ initialAudience = "clinic", urlError = null }: { initialAudience?: AuthAudience; urlError?: string | null }) {
  const [audience, setAudience] = useState<AuthAudience>(initialAudience);
  const [method, setMethod] = useState<AuthMethod>("email");
  const [showPassword, setShowPassword] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  // Email and phone are controlled so they survive a failed attempt. The password stays uncontrolled and is read from the form.
  const [email, setEmail] = useState("");
  const [phoneCountry, setPhoneCountry] = useState<string>(DEFAULT_COUNTRY);
  const [phoneNational, setPhoneNational] = useState("");
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  const [state, formAction, pending] = useActionState(signInAction, null);
  const hydrated = useHydrated();
  const toast = useToast();
  const isClinic = audience === "clinic";
  const usePhone = method === "phone";

  // A failed sign-in, and a failure sent back in the URL, are shown as toasts.
  useEffect(() => {
    if (state?.error) toast.error(state.error);
  }, [state, toast]);
  useEffect(() => {
    if (urlError && URL_ERRORS[urlError]) toast.error(URL_ERRORS[urlError]);
  }, [urlError, toast]);

  const errorFor = (key: "email" | "password" | "phone") => clientErrors[key] ?? state?.fieldErrors?.[key];
  const emailMessage = errorFor("email");
  const passwordMessage = errorFor("password");
  const phoneMessage = errorFor("phone");

  const onEmailChange = (e: ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    // Once a problem is shown, re-check as the person types so the message clears as soon as it is fixed.
    if (clientErrors.email) setClientErrors((prev) => ({ ...prev, email: emailError(e.target.value) }));
  };
  const onEmailBlur = () => setClientErrors((prev) => ({ ...prev, email: emailError(email) }));

  const onPhoneChange = (value: string) => {
    setPhoneNational(value);
    if (clientErrors.phone) setClientErrors((prev) => ({ ...prev, phone: phoneError(phoneCountry, value) }));
  };
  const onPhoneCountry = (code: string) => {
    setPhoneCountry(code);
    if (clientErrors.phone) setClientErrors((prev) => ({ ...prev, phone: phoneError(code, phoneNational) }));
  };

  const onPasswordChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (clientErrors.password) setClientErrors((prev) => ({ ...prev, password: signInPasswordError(e.target.value) }));
  };
  const onPasswordBlur = (e: FocusEvent<HTMLInputElement>) => setClientErrors((prev) => ({ ...prev, password: signInPasswordError(e.target.value) }));

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    const data = new FormData(e.currentTarget);
    const phoneProblem = usePhone ? phoneError(phoneCountry, phoneNational) : undefined;
    const found = validateSignIn({
      email: String(data.get("email") ?? ""),
      password: String(data.get("password") ?? ""),
      method: usePhone ? "phone" : "email",
      phoneProblem,
    });
    setClientErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      // Stop the submit and send focus to the first field that needs fixing.
      e.preventDefault();
      if (first === "phone") document.getElementById("login-phone")?.focus();
      else (e.currentTarget.elements.namedItem(first) as HTMLInputElement | null)?.focus();
    }
  };

  return (
    <AuthShell
      audience={audience}
      title={"Welcome back"}
      subtitle={isClinic ? "Sign in to your clinic workspace." : "Sign in to see your records from your clinic."}
      footer={
        isClinic ? (
          <>
            {"New to Swwasth OS?"}{" "}
            <Link href="/signup" className="font-label text-label-lg text-primary underline underline-offset-4">
              {"Create a clinic account"}
            </Link>
          </>
        ) : (
          <>
            {"New to Swwasth OS?"}{" "}
            <Link href="/signup?as=patient" className="font-label text-label-lg text-primary underline underline-offset-4">
              {"Create a patient account"}
            </Link>
          </>
        )
      }
    >
      <fieldset className="mb-gutter-lg">
        <legend className="mb-gutter-sm font-label text-label-lg text-on-surface">I am signing in as</legend>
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
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full border-2 ${selected ? "border-primary" : "border-outline"}`}
                    aria-hidden="true"
                  >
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

      <div className="mb-gutter-lg">
        <MethodToggle value={method} onChange={setMethod} label="Sign in with" />
      </div>

      {method === "email" && <GoogleButton audience={audience} intent="signin" label="Sign in with Google" />}

      {method === "email" && (
        <div className="my-gutter-lg">
          <OrDivider />
        </div>
      )}

      <form action={formAction} onSubmit={onSubmit} noValidate className="flex flex-col gap-gutter-lg">
        <input type="hidden" name="audience" value={audience} />
        <input type="hidden" name="method" value={usePhone ? "phone" : "email"} />
        {usePhone && (
          <>
            <input type="hidden" name="phoneCountry" value={phoneCountry} />
            <input type="hidden" name="phone" value={phoneNational} />
          </>
        )}

        {usePhone ? (
          <PhoneField
            id="login-phone"
            label="Phone number"
            country={phoneCountry}
            national={phoneNational}
            onCountry={onPhoneCountry}
            onNational={onPhoneChange}
            error={phoneMessage}
          />
        ) : (
          <div className="flex flex-col gap-1.5">
            <label className={fieldLabel}>
              {isClinic ? "Work email" : "Email"}
              <input
                type="email"
                name="email"
                autoComplete="email"
                inputMode="email"
                spellCheck={false}
                placeholder={isClinic ? "you@clinic.com" : "you@example.com"}
                value={email}
                onChange={onEmailChange}
                onBlur={onEmailBlur}
                aria-invalid={emailMessage ? true : undefined}
                aria-describedby={emailMessage ? "login-email-error" : undefined}
                className={inputClass(!!emailMessage)}
              />
            </label>
            <FieldError id="login-email-error" message={emailMessage} />
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label className={fieldLabel}>
            {"Password"}
            <span className="relative">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                onChange={onPasswordChange}
                onBlur={onPasswordBlur}
                onKeyDown={(e) => setCapsOn(e.getModifierState("CapsLock"))}
                onKeyUp={(e) => setCapsOn(e.getModifierState("CapsLock"))}
                aria-invalid={passwordMessage ? true : undefined}
                aria-describedby={passwordMessage ? "login-password-error" : undefined}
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
          <FieldError id="login-password-error" message={passwordMessage} />
          {capsOn && !passwordMessage && (
            <p role="status" className="flex items-center gap-1.5 font-body text-body-sm text-warning">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">warning</span>
              Caps Lock is on
            </p>
          )}
          {/* Below the password field, so Tab goes from Email straight to Password. */}
          <Link href="#" className="self-end font-label text-label-md text-primary underline underline-offset-4">
            {"Forgot password?"}
          </Link>
        </div>

        <button type="submit" disabled={pending || !hydrated} className={authSubmitButton}>
          {isClinic ? "Sign in to clinic workspace" : "Sign in as patient"}
        </button>
      </form>
      {pending && (
        <AuthTransition
          title={isClinic ? "Signing you in" : "Opening your health records"}
          detail={isClinic ? "Getting your clinic workspace ready." : "Fetching your appointments, prescriptions and bills."}
        />
      )}
    </AuthShell>
  );
}
