"use client";

import { useEffect, useState, type FormEvent } from "react";
import { FieldError, inputClass, primaryButton } from "@/components/auth/auth-shell";
import { PhoneField, a11y, Field } from "@/components/onboarding/ui";
import { BLOOD_GROUP_CHOICES, SEX_CHOICES, validateRegisterPatient, type PatientFormErrors, type RegisterPatientInput } from "@/lib/patient-form";
import { splitPhone } from "@/lib/phone";
import { Icon } from "./ui";
import { useToast } from "@/components/toast";

/** What GET /api/patients/[id] returns. Sex is the one-letter code used on the record. */
type RecordDetails = {
  name: string;
  dob: string;
  sex: string;
  email: string;
  phone: string;
  bloodGroup: string;
  emergencyContact: { name: string; relation: string; phone: string };
};

const SEX_FROM_LETTER: Record<string, string> = { M: "MALE", F: "FEMALE", O: "OTHER" };
const FIELD_ORDER: (keyof RegisterPatientInput)[] = ["fullName", "dateOfBirth", "sex", "phone", "email", "bloodGroup", "emergencyName", "emergencyRelation", "emergencyPhone"];

function toForm(p: RecordDetails): RegisterPatientInput {
  const phone = splitPhone(p.phone);
  const emergency = splitPhone(p.emergencyContact.phone);
  return {
    fullName: p.name,
    dateOfBirth: p.dob,
    sex: SEX_FROM_LETTER[p.sex] ?? "UNKNOWN",
    phoneCountry: phone.country,
    phone: phone.national,
    email: p.email,
    bloodGroup: p.bloodGroup,
    emergencyName: p.emergencyContact.name,
    emergencyRelation: p.emergencyContact.relation,
    emergencyPhoneCountry: emergency.country,
    emergencyPhone: emergency.national,
    allergies: "",
    conditions: "",
  };
}

/**
 * Change a patient's basic details, contact and emergency contact. Allergies and conditions are changed from the
 * record itself, so they are left out here. Opens over the Patients page.
 */
export default function EditPatientDialog({ patientId, onClose, onSaved }: { patientId: string; onClose: () => void; onSaved: () => void }) {
  const [values, setValues] = useState<RegisterPatientInput | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [errors, setErrors] = useState<PatientFormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();

  // Load the current details once the dialog opens.
  useEffect(() => {
    let alive = true;
    fetch(`/api/patients/${patientId}`, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!alive) return;
        if (!res.ok) {
          setLoadError(body?.error ?? "Could not load this patient. Try again.");
          return;
        }
        setValues(toForm(body as RecordDetails));
      })
      .catch(() => {
        if (alive) setLoadError("Oops, looks like your internet is not working. Check the connection and try again.");
      });
    return () => {
      alive = false;
    };
  }, [patientId]);

  // Escape closes the dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, submitting]);

  const set = <K extends keyof RegisterPatientInput>(key: K, value: RegisterPatientInput[K]) => {
    setValues((v) => (v ? { ...v, [key]: value } : v));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined as unknown as string }));
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!values || submitting) return;
    const found = validateRegisterPatient(values);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      const first = FIELD_ORDER.find((k) => found[k]);
      if (first) requestAnimationFrame(() => document.getElementById(first)?.focus());
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/patients/${patientId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (res.ok) {
        toast.success("Patient details saved.");
        onSaved();
        return;
      }
      if (res.status === 400) setErrors((body?.fieldErrors as PatientFormErrors) ?? {});
      toast.error(body?.error ?? "Could not save the changes. Try again.");
    } catch {
      toast.error("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const err = (k: keyof RegisterPatientInput) => errors[k] || undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-on-surface/50 px-gutter-md py-gutter-xl" onMouseDown={(e) => e.target === e.currentTarget && !submitting && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="edit-patient-title" className="saas-shadow flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-outline-variant bg-surface">
        <div className="flex items-start justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
          <div>
            <h2 id="edit-patient-title" className="font-headline text-headline-md text-on-surface">
              Edit patient details
            </h2>
            <p className="mt-1 font-body text-body-sm text-on-surface-variant">Allergies and long-term conditions are changed from the patient record.</p>
          </div>
          <button type="button" onClick={onClose} disabled={submitting} aria-label="Close" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface disabled:opacity-50">
            <Icon name="close" className="text-title-lg" />
          </button>
        </div>

        {loadError ? (
          <div className="flex flex-col gap-gutter-md p-gutter-lg">
            <p role="alert" className="rounded-sm bg-error-container px-gutter-md py-2 font-body text-body-sm text-on-error-container">
              {loadError}
            </p>
            <div className="flex justify-end">
              <button type="button" onClick={onClose} className="rounded-full border border-outline-variant px-gutter-lg py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-container-low">
                Close
              </button>
            </div>
          </div>
        ) : !values ? (
          <div className="flex flex-col gap-gutter-md p-gutter-lg" aria-busy="true" aria-live="polite">
            <p className="font-body text-body-md text-on-surface-variant">Loading details…</p>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="flex flex-col gap-gutter-xl overflow-y-auto p-gutter-lg">
              <section className="flex flex-col gap-gutter-md">
                <h3 className="font-label text-label-lg uppercase tracking-wider text-on-surface-variant">Basic details</h3>
                <Field id="fullName" label="Full name" error={err("fullName")}>
                  <input type="text" autoComplete="off" autoFocus value={values.fullName} onChange={(e) => set("fullName", e.target.value)} className={inputClass(!!err("fullName"))} {...a11y("fullName", err("fullName"))} />
                </Field>
                <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
                  <Field id="dateOfBirth" label="Date of birth" error={err("dateOfBirth")}>
                    <input type="date" max={new Date().toISOString().slice(0, 10)} value={values.dateOfBirth} onChange={(e) => set("dateOfBirth", e.target.value)} className={inputClass(!!err("dateOfBirth"))} {...a11y("dateOfBirth", err("dateOfBirth"))} />
                  </Field>
                  <Field id="bloodGroup" label="Blood group (optional)" error={err("bloodGroup")}>
                    <select value={values.bloodGroup} onChange={(e) => set("bloodGroup", e.target.value)} className={inputClass(!!err("bloodGroup"), "appearance-none")} {...a11y("bloodGroup", err("bloodGroup"))}>
                      <option value="">Not recorded</option>
                      {BLOOD_GROUP_CHOICES.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <fieldset id="sex" tabIndex={-1} aria-invalid={err("sex") ? true : undefined} aria-describedby={err("sex") ? "sex-error" : undefined} className="flex flex-col gap-1.5">
                  <legend className={`mb-1.5 font-label text-label-lg ${err("sex") ? "text-error" : "text-on-surface"}`}>Sex</legend>
                  <div className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-4">
                    {SEX_CHOICES.map((o) => {
                      const selected = values.sex === o.value;
                      return (
                        <label key={o.value} className={`flex cursor-pointer items-center justify-center rounded-md border px-gutter-sm py-2.5 text-center font-label text-label-lg transition-colors duration-state-change focus-within:ring-[3px] focus-within:ring-emerald/30 ${selected ? "border-primary bg-soft-mint text-on-surface" : "border-outline-variant bg-surface text-on-surface-variant hover:border-outline"}`}>
                          <input type="radio" name="sex" value={o.value} checked={selected} onChange={() => set("sex", o.value)} className="sr-only" />
                          {o.label}
                        </label>
                      );
                    })}
                  </div>
                  <FieldError id="sex-error" message={err("sex")} />
                </fieldset>
              </section>

              <section className="flex flex-col gap-gutter-md">
                <h3 className="font-label text-label-lg uppercase tracking-wider text-on-surface-variant">Contact</h3>
                <PhoneField id="phone" label="Mobile number" hint="Used for appointment reminders. Choose the country first." country={values.phoneCountry} national={values.phone} onCountry={(c) => set("phoneCountry", c)} onNational={(v) => set("phone", v)} error={err("phone")} />
                <Field id="email" label="Email (optional)" error={err("email")}>
                  <input type="email" autoComplete="off" inputMode="email" spellCheck={false} value={values.email} onChange={(e) => set("email", e.target.value)} placeholder="name@example.com" className={inputClass(!!err("email"))} {...a11y("email", err("email"))} />
                </Field>
              </section>

              <section className="flex flex-col gap-gutter-md rounded-md border border-outline-variant bg-background p-gutter-md">
                <h3 className="font-label text-label-lg text-on-surface">Emergency contact (optional)</h3>
                <Field id="emergencyName" label="Their name" error={err("emergencyName")}>
                  <input type="text" value={values.emergencyName} onChange={(e) => set("emergencyName", e.target.value)} className={inputClass(!!err("emergencyName"))} {...a11y("emergencyName", err("emergencyName"))} />
                </Field>
                <Field id="emergencyRelation" label="How they are related" error={err("emergencyRelation")}>
                  <input type="text" value={values.emergencyRelation} onChange={(e) => set("emergencyRelation", e.target.value)} placeholder="For example, spouse or parent" className={inputClass(!!err("emergencyRelation"))} {...a11y("emergencyRelation", err("emergencyRelation"))} />
                </Field>
                <PhoneField id="emergencyPhone" label="Their phone number" country={values.emergencyPhoneCountry} national={values.emergencyPhone} onCountry={(c) => set("emergencyPhoneCountry", c)} onNational={(v) => set("emergencyPhone", v)} error={err("emergencyPhone")} />
              </section>
            </div>

            <div className="flex flex-col-reverse gap-gutter-sm border-t border-outline-variant bg-background px-gutter-lg py-gutter-md sm:flex-row sm:items-center sm:justify-end">
              <button type="button" onClick={onClose} disabled={submitting} className="rounded-sm px-gutter-md py-2.5 font-label text-label-lg text-on-surface-variant hover:text-on-surface disabled:opacity-50">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className={`${primaryButton} sm:w-auto sm:min-w-[200px] sm:px-gutter-xl`}>
                {submitting ? "Saving…" : "Save changes"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
