"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { Avatar, Badge, Icon } from "../ui";
import { Field, input, Notice, Section } from "./settings-ui";
import { PhoneField } from "@/components/onboarding/ui";
import { Skeleton } from "../skeleton";
import { compressImageFile } from "@/lib/image-compress-client";
import { OTHER_SPECIALITY, SPECIALITY_GROUPS, currentSpeciality, splitChoice, SPECIALITIES } from "@/lib/onboarding/validation";
import { QualificationsInput } from "./qualifications-input";
import type { ProfileView } from "@/lib/profile-data";
import { useToast } from "@/components/toast";

type Form = {
  fullName: string;
  phoneCountry: string;
  phone: string;
  /** The dropdown choice: a speciality from the list, or OTHER_SPECIALITY. */
  speciality: string;
  /** Text for the speciality when "Other" is chosen. */
  specialityOther: string;
  qualifications: string;
  registrationNumber: string;
  registeringBody: string;
  yearsExperience: string;
};

const fromView = (v: ProfileView): Form => {
  const speciality = splitChoice(currentSpeciality(v.doctor?.speciality), SPECIALITIES, OTHER_SPECIALITY);
  return {
    fullName: v.fullName,
    phoneCountry: v.phoneCountry,
    phone: v.phone,
    speciality: speciality.choice,
    specialityOther: speciality.otherText,
    qualifications: v.doctor?.qualifications ?? "",
    registrationNumber: v.doctor?.registrationNumber ?? "",
    registeringBody: v.doctor?.registeringBody ?? "",
    yearsExperience: v.doctor?.yearsExperience ?? "",
  };
};

const NETWORK_ERROR = "Oops, looks like your internet is not working. Check the connection and try again.";
const SUPPORT_EMAIL = "support@swwasthos.online";

/**
 * Your profile. Loads from /api/profile and saves each section on its own. The sign-in email is shown
 * but cannot be changed here. Clinic-wide settings (currency, date display, prescription signature) are
 * on the clinic settings page.
 */
export default function ProfileSettings() {
  const [view, setView] = useState<ProfileView | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const toast = useToast();

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/profile", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error ?? "Could not load your profile.");
        const v = body as ProfileView;
        setView(v);
        setForm(fromView(v));
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setLoadError(err instanceof Error ? err.message : "Could not load your profile.");
      });
    return () => controller.abort();
  }, [reloadKey]);

  const set = (k: keyof Form) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (!form) return;
    setForm({ ...form, [k]: e.target.value });
    if (errors[k]) setErrors({ ...errors, [k]: "" });
  };

  // Saves some of the fields. Each section sends only its own fields.
  const save = async (section: string, fields: Partial<Form>) => {
    setBusy(section);
    setErrors({});
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrors((body?.fieldErrors as Record<string, string>) ?? {});
        toast.error(body?.error ?? "Could not save. Try again.");
        return false;
      }
      const v = body as ProfileView;
      setView(v);
      setForm((prev) => ({ ...(prev ?? fromView(v)), ...fromView(v) }));
      toast.success("Saved.");
      return true;
    } catch {
      toast.error(NETWORK_ERROR);
      return false;
    } finally {
      setBusy(null);
    }
  };

  const onPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy("photo");
    try {
      // Shrunk in the browser first (the server compresses again), so large phone photos upload quickly.
      const small = await compressImageFile(file, { maxEdge: 1024, type: "image/webp", quality: 0.85 });
      const data = new FormData();
      data.append("kind", "avatar");
      data.append("file", small);
      const res = await fetch("/api/uploads", { method: "POST", body: data, cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(body?.error ?? "Could not upload the photo. Try again.");
        return;
      }
      setReloadKey((n) => n + 1);
      toast.success("Photo updated.");
    } catch {
      toast.error(NETWORK_ERROR);
    } finally {
      setBusy(null);
    }
  };

  if (loadError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-md border border-outline-variant bg-surface p-gutter-lg">
        <p className="font-title text-title-md text-on-surface">We could not load your profile.</p>
        <p className="font-body text-body-md text-on-surface-variant">{loadError}</p>
        <button type="button" onClick={() => setReloadKey((n) => n + 1)} className="rounded-full bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
          Try again
        </button>
      </div>
    );
  }

  if (!view || !form) {
    return (
      <div role="status" aria-busy="true" className="flex flex-col gap-gutter-lg">
        <span className="sr-only">Loading your profile</span>
        {[0, 1, 2].map((i) => (
          <div key={i} className="card-shadow rounded-lg border border-outline-variant bg-surface p-gutter-lg">
            <Skeleton className="h-5 w-40" />
            <div className="mt-gutter-lg grid grid-cols-1 gap-gutter-md xl:grid-cols-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const fieldError = (k: string) => (errors[k] ? <span className="font-body text-body-sm font-normal text-error">{errors[k]}</span> : null);

  return (
    <>
      <Section
        title="Your profile"
        description="How you appear to your team and on patient-facing pages."
        onSave={() => save("profile", { fullName: form.fullName, phoneCountry: form.phoneCountry, phone: form.phone })}
      >
        <div className="flex flex-wrap items-center gap-gutter-md">
          {view.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- profile picture served from the public storage bucket
            <img src={view.avatarUrl} alt="Your profile photo" className="h-16 w-16 rounded-md object-cover" />
          ) : (
            <Avatar name={form.fullName || view.fullName} size="lg" />
          )}
          <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low focus-within:ring-[3px] focus-within:ring-emerald/30">
            <Icon name="upload" className="text-title-md" />
            {busy === "photo" ? "Uploading…" : "Upload photo"}
            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy === "photo"} onChange={onPhoto} className="sr-only" />
          </label>
          <p className="font-body text-body-sm text-on-surface-variant sm:ml-auto">PNG, JPEG or WebP, under 2 MB.</p>
        </div>
        <div className="grid grid-cols-1 gap-gutter-md xl:grid-cols-2">
          <Field label="Full name" className="xl:col-span-1">
            <input value={form.fullName} onChange={set("fullName")} autoComplete="name" className={input} />
            {fieldError("fullName")}
          </Field>
          <Field label="Sign-in email" hint={`Used to sign in. To change it, write to ${SUPPORT_EMAIL}.`}>
            <span className="relative">
              <input type="email" value={view.email} disabled readOnly aria-describedby="email-lock" className={`${input} pr-24`} />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                <Icon name="lock" className="text-title-md text-on-surface-variant" />
                <Badge tone="success">Verified</Badge>
              </span>
            </span>
          </Field>
          <div className="xl:col-span-2">
            <PhoneField
              id="profilePhone"
              label="Mobile number"
              hint="Choose your country, then type the number. Used for sign-in codes if you turn on two-step verification."
              country={form.phoneCountry}
              national={form.phone}
              onCountry={(c) => setForm({ ...form, phoneCountry: c })}
              onNational={(v) => setForm({ ...form, phone: v })}
              error={errors.phone}
            />
          </div>
          <Field label="Role">
            <input value={view.roleLabel} disabled readOnly className={input} />
          </Field>
        </div>
        {busy === "profile" && <p className="font-body text-body-sm text-on-surface-variant">Saving…</p>}
      </Section>

      <Section
        title="Professional details"
        description={view.isDoctor ? "Printed on prescriptions and shown on your booking page." : "Only doctors have professional details."}
        onSave={view.isDoctor ? () => save("professional", {
          speciality: form.speciality === OTHER_SPECIALITY ? form.specialityOther.trim() : form.speciality,
          qualifications: form.qualifications,
          registrationNumber: form.registrationNumber,
          registeringBody: form.registeringBody,
          yearsExperience: form.yearsExperience,
        }) : undefined}
      >
        {view.isDoctor ? (
          <>
            <div className="grid grid-cols-1 gap-gutter-md xl:grid-cols-2">
              <Field label="Speciality">
                <select value={form.speciality} onChange={set("speciality")} className={input}>
                  <option value="">Choose your speciality</option>
                  {SPECIALITY_GROUPS.map((g) => (
                    <optgroup key={g.label} label={g.label}>
                      {g.options.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                {fieldError("speciality")}
                {form.speciality === OTHER_SPECIALITY && (
                  <input
                    value={form.specialityOther}
                    onChange={set("specialityOther")}
                    placeholder="Describe your speciality"
                    aria-label="Describe your speciality"
                    className={`${input} mt-1`}
                  />
                )}
                {form.speciality === OTHER_SPECIALITY && fieldError("specialityOther")}
              </Field>
              <Field label="Qualifications" hint="Type one, then press Enter or a comma to add it. For example, MBBS, MD (General Medicine).">
                <QualificationsInput
                  id="qualifications"
                  value={form.qualifications}
                  invalid={!!errors.qualifications}
                  onChange={(next) => {
                    setForm((prev) => (prev ? { ...prev, qualifications: next } : prev));
                    if (errors.qualifications) setErrors({ ...errors, qualifications: "" });
                  }}
                />
                {fieldError("qualifications")}
              </Field>
              <Field label="Medical registration number">
                <input value={form.registrationNumber} onChange={set("registrationNumber")} className={input} />
                {fieldError("registrationNumber")}
              </Field>
              <Field label="Registering authority" hint="For example, the medical council you are registered with.">
                <input value={form.registeringBody} onChange={set("registeringBody")} className={input} />
                {fieldError("registeringBody")}
              </Field>
              <Field label="Years in practice">
                <input type="text" inputMode="numeric" value={form.yearsExperience} onChange={set("yearsExperience")} className={input} />
                {fieldError("yearsExperience")}
              </Field>
            </div>
            <Notice>
              {view.doctor?.verified
                ? "Your registration is verified."
                : "Your registration is checked by our team before it is marked verified. Changing the number or authority starts the check again."}
            </Notice>
          </>
        ) : (
          <Notice>Doctors add their speciality and registration here. You can see your role above.</Notice>
        )}
      </Section>
    </>
  );
}
