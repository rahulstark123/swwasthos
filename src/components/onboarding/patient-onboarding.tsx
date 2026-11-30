"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import AuthTransition from "@/components/auth/auth-transition";
import { FieldError } from "@/components/auth/auth-shell";
import { completePatientIntake } from "@/lib/onboarding/actions";
import {
  BLOOD_GROUPS,
  PATIENT_STEPS,
  SEX_OPTIONS,
  validatePatientStep,
  type Errors,
  type PatientIntakeInput,
  type PatientStepId,
} from "@/lib/onboarding/validation";
import { Field, PhoneField, StepFrame, a11y, textInput, type StepInfo } from "./ui";

const steps: (StepInfo & { id: PatientStepId })[] = [
  { id: "personal", title: "About you", description: "Basic details your clinic uses to identify your records." },
  { id: "contact", title: "Where to reach you", description: "Your address and an emergency contact your clinic can call." },
  { id: "health", title: "Your health background", description: "Optional, but it helps your doctor. Add what you are comfortable sharing, and update it any time." },
  { id: "consent", title: "Your permissions", description: "Choose how your information can be used. You can change these later." },
];

export default function PatientOnboarding({ fullName, initial }: { fullName: string; initial: PatientIntakeInput }) {
  const [index, setIndex] = useState(0);
  const [values, setValues] = useState<PatientIntakeInput>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const current = steps[index].id;
  const firstName = fullName.split(" ")[0] || "there";

  const set = <K extends keyof PatientIntakeInput>(key: K, value: PatientIntakeInput[K]) => {
    const next = { ...values, [key]: value };
    setValues(next);
    if (Object.keys(errors).length > 0) setErrors(validatePatientStep(current, next));
  };

  const focusFirst = (found: Errors) => {
    const key = Object.keys(found)[0];
    requestAnimationFrame(() => document.getElementById(key)?.focus());
  };

  const goTo = (i: number) => {
    setErrors({});
    setServerError(null);
    setIndex(i);
  };

  const finish = () => {
    const badIndex = PATIENT_STEPS.findIndex((s) => Object.keys(validatePatientStep(s, values)).length > 0);
    if (badIndex >= 0) {
      const found = validatePatientStep(PATIENT_STEPS[badIndex], values);
      goTo(badIndex);
      setErrors(found);
      focusFirst(found);
      return;
    }
    startTransition(async () => {
      const result = await completePatientIntake(values);
      if (!result) return;
      if (result.error) setServerError(result.error);
      if (result.errors) {
        const i = PATIENT_STEPS.findIndex((s) => Object.keys(validatePatientStep(s, values)).length > 0);
        if (i >= 0) setIndex(i);
        setErrors(result.errors);
        setServerError("Some details need fixing. Check the highlighted fields.");
      }
    });
  };

  const next = () => {
    if (current === "consent") return finish();
    const found = validatePatientStep(current, values);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      focusFirst(found);
      return;
    }
    goTo(index + 1);
  };

  let body: ReactNode;

  if (current === "personal") {
    body = (
      <>
        <Field id="dateOfBirth" label="Date of birth" error={errors.dateOfBirth}>
          <input type="date" value={values.dateOfBirth} max={new Date().toISOString().slice(0, 10)} onChange={(e) => set("dateOfBirth", e.target.value)} className={textInput(errors.dateOfBirth)} {...a11y("dateOfBirth", errors.dateOfBirth)} />
        </Field>
        <fieldset id="sex" tabIndex={-1} aria-invalid={errors.sex ? true : undefined} aria-describedby={errors.sex ? "sex-error" : undefined} className="flex flex-col gap-1.5">
          <legend className={`mb-1.5 font-label text-label-lg ${errors.sex ? "text-error" : "text-on-surface"}`}>Sex</legend>
          <div className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-4">
            {SEX_OPTIONS.map((o) => {
              const selected = values.sex === o.value;
              return (
                <label
                  key={o.value}
                  className={`flex cursor-pointer items-center justify-center rounded-md border px-gutter-sm py-2.5 text-center font-label text-label-lg transition-colors duration-state-change focus-within:ring-[3px] focus-within:ring-emerald/30 ${
                    selected ? "border-primary bg-soft-mint text-on-surface" : "border-outline-variant bg-surface text-on-surface-variant hover:border-outline"
                  }`}
                >
                  <input type="radio" name="sex" value={o.value} checked={selected} onChange={() => set("sex", o.value)} className="sr-only" />
                  {o.label}
                </label>
              );
            })}
          </div>
          <FieldError id="sex-error" message={errors.sex} />
        </fieldset>
        <PhoneField
          id="phone"
          label="Mobile number"
          hint="We use this to send appointment reminders. Choose your country first."
          country={values.phoneCountry}
          national={values.phone}
          onCountry={(code) => set("phoneCountry", code)}
          onNational={(v) => set("phone", v)}
          error={errors.phone}
        />
        <Field id="bloodGroup" label="Blood group (optional)" error={errors.bloodGroup}>
          <select value={values.bloodGroup} onChange={(e) => set("bloodGroup", e.target.value)} className={textInput(errors.bloodGroup, "appearance-none")} {...a11y("bloodGroup", errors.bloodGroup)}>
            <option value="">Not added</option>
            {BLOOD_GROUPS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </Field>
      </>
    );
  } else if (current === "contact") {
    body = (
      <>
        <Field id="city" label="City" error={errors.city}>
          <input type="text" autoComplete="address-level2" value={values.city} onChange={(e) => set("city", e.target.value)} className={textInput(errors.city)} {...a11y("city", errors.city)} />
        </Field>
        <Field id="address" label="Home address" error={errors.address}>
          <textarea rows={3} autoComplete="street-address" value={values.address} onChange={(e) => set("address", e.target.value)} className={`${textInput(errors.address)} resize-y`} {...a11y("address", errors.address)} />
        </Field>
        <div className="flex flex-col gap-gutter-lg rounded-md border border-outline-variant bg-background p-gutter-lg">
          <p className="font-label text-label-lg text-on-surface">Emergency contact</p>
          <Field id="emergencyName" label="Their name" error={errors.emergencyName}>
            <input type="text" value={values.emergencyName} onChange={(e) => set("emergencyName", e.target.value)} className={textInput(errors.emergencyName)} {...a11y("emergencyName", errors.emergencyName)} />
          </Field>
          <Field id="emergencyRelation" label="How they are related to you" hint="For example, spouse, parent or sibling." error={errors.emergencyRelation}>
            <input type="text" value={values.emergencyRelation} onChange={(e) => set("emergencyRelation", e.target.value)} className={textInput(errors.emergencyRelation)} {...a11y("emergencyRelation", errors.emergencyRelation)} />
          </Field>
          <PhoneField
            id="emergencyPhone"
            label="Their phone number"
            country={values.emergencyPhoneCountry}
            national={values.emergencyPhone}
            onCountry={(code) => set("emergencyPhoneCountry", code)}
            onNational={(v) => set("emergencyPhone", v)}
            error={errors.emergencyPhone}
          />
        </div>
      </>
    );
  } else if (current === "health") {
    body = (
      <>
        <Field id="allergies" label="Allergies" hint="Medicines, food or anything else. Separate them with commas. Leave blank if none." error={errors.allergies}>
          <textarea rows={2} value={values.allergies} onChange={(e) => set("allergies", e.target.value)} className={`${textInput(errors.allergies)} resize-y`} {...a11y("allergies", errors.allergies)} />
        </Field>
        <Field id="conditions" label="Long-term conditions" hint="For example, diabetes, asthma or high blood pressure." error={errors.conditions}>
          <textarea rows={2} value={values.conditions} onChange={(e) => set("conditions", e.target.value)} className={`${textInput(errors.conditions)} resize-y`} {...a11y("conditions", errors.conditions)} />
        </Field>
        <Field id="medications" label="Medicines you take now (optional)" error={errors.medications}>
          <textarea rows={2} value={values.medications} onChange={(e) => set("medications", e.target.value)} className={`${textInput(errors.medications)} resize-y`} {...a11y("medications", errors.medications)} />
        </Field>
      </>
    );
  } else {
    body = (
      <>
        <div className="flex flex-col gap-gutter-md">
          <Consent
            id="consentCare"
            checked={values.consentCare}
            onChange={(v) => set("consentCare", v)}
            error={errors.consentCare}
            required
            title="Use my records for my care and bills"
            text="Your clinic uses your details to book appointments, keep your health record and issue bills. You can't use the portal without this."
          />
          <Consent
            id="consentRecords"
            checked={values.consentRecords}
            onChange={(v) => set("consentRecords", v)}
            title="Let my clinic's team see my history when I visit"
            text="Lets the clinic you visit see the health details you added here, so you don't have to repeat them."
          />
          <Consent
            id="consentMarketing"
            checked={values.consentMarketing}
            onChange={(v) => set("consentMarketing", v)}
            title="Send me reminders and health updates"
            text="Reminders by message and email. Never advertising from other companies."
          />
        </div>
        <p className="font-body text-body-sm text-on-surface-variant">
          Read how we handle your information in our <Link href="/privacy" className="text-primary underline underline-offset-4">privacy policy</Link>.
        </p>
      </>
    );
  }

  return (
    <>
      <StepFrame
        steps={steps}
        index={index}
        onBack={() => goTo(index - 1)}
        onNext={next}
        busy={pending}
        nextLabel={current === "consent" ? "Finish setup" : "Continue"}
        banner={
          <>
            {index === 0 && (
              <p className="font-body text-body-md text-on-surface-variant">Hi {firstName}. This takes about two minutes.</p>
            )}
            {serverError && (
              <p role="alert" className="rounded-sm bg-error-container px-gutter-md py-2 font-body text-body-sm text-on-error-container">
                {serverError}
              </p>
            )}
          </>
        }
      >
        {body}
      </StepFrame>
      {pending && <AuthTransition title="Setting up your record" detail="Saving your details and opening your health record." />}
    </>
  );
}

function Consent({
  id,
  checked,
  onChange,
  title,
  text,
  error,
  required = false,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  title: string;
  text: string;
  error?: string;
  required?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        className={`flex cursor-pointer items-start gap-gutter-md rounded-md border p-gutter-md transition-colors duration-state-change ${
          error ? "border-error bg-error-container/30" : checked ? "border-primary bg-soft-mint" : "border-outline-variant bg-surface hover:border-outline"
        }`}
      >
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-1 h-4 w-4 shrink-0 rounded-sm border-outline text-primary focus:ring-[3px] focus:ring-emerald/20"
        />
        <span className="flex flex-col gap-1">
          <span className="font-label text-label-lg text-on-surface">
            {title}
            {required && <span className="ml-1 font-body text-body-sm text-on-surface-variant">(required)</span>}
          </span>
          <span className="font-body text-body-sm text-on-surface-variant">{text}</span>
        </span>
      </label>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}
