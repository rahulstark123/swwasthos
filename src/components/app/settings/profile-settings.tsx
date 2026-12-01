"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { Avatar, Badge, Icon } from "../ui";
import { Field, input, Notice, Section } from "./settings-ui";
import { PhoneField } from "@/components/onboarding/ui";
import { Skeleton } from "../skeleton";
import SignaturePad from "./signature-pad";
import { DATE_FORMATS, MAX_SIGNATURE_CHARS } from "@/lib/profile-form";
import { compressImageFile, fileToDataUrl } from "@/lib/image-compress-client";
import { SPECIALITIES } from "@/lib/onboarding/validation";
import type { ProfileView } from "@/lib/profile-data";

type Form = {
  fullName: string;
  phoneCountry: string;
  phone: string;
  dateFormat: string;
  speciality: string;
  qualifications: string;
  registrationNumber: string;
  registeringBody: string;
  yearsExperience: string;
};

const fromView = (v: ProfileView): Form => ({
  fullName: v.fullName,
  phoneCountry: v.phoneCountry,
  phone: v.phone,
  dateFormat: v.dateFormat,
  speciality: v.doctor?.speciality ?? "",
  qualifications: v.doctor?.qualifications ?? "",
  registrationNumber: v.doctor?.registrationNumber ?? "",
  registeringBody: v.doctor?.registeringBody ?? "",
  yearsExperience: v.doctor?.yearsExperience ?? "",
});

type Notice = { section: string; tone: "success" | "error"; text: string } | null;

const SUPPORT_EMAIL = "support@swwasthos.online";

/**
 * Your profile. Loads from /api/profile and saves each section on its own. The sign-in email is shown
 * but cannot be changed here.
 */
export default function ProfileSettings() {
  const [view, setView] = useState<ProfileView | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [signatureTab, setSignatureTab] = useState<"draw" | "upload">("draw");
  const [reloadKey, setReloadKey] = useState(0);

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
    setNotice(null);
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
        setNotice({ section, tone: "error", text: body?.error ?? "Could not save. Try again." });
        return;
      }
      const v = body as ProfileView;
      setView(v);
      setForm((prev) => ({ ...(prev ?? fromView(v)), ...fromView(v) }));
      setNotice({ section, tone: "success", text: "Saved." });
    } catch {
      setNotice({ section, tone: "error", text: "Oops, looks like your internet is not working. Check the connection and try again." });
    } finally {
      setBusy(null);
    }
  };

  const saveSignature = async (method: "DRAWN" | "UPLOADED", image: string) => {
    setBusy("signature");
    setNotice(null);
    try {
      const res = await fetch("/api/profile/signature", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method, image }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setNotice({ section: "signature", tone: "error", text: body?.error ?? "Could not save the signature." });
        return;
      }
      setReloadKey((n) => n + 1);
      setNotice({ section: "signature", tone: "success", text: "Signature saved. It will appear on prescriptions you sign." });
    } finally {
      setBusy(null);
    }
  };

  const removeSignature = async () => {
    setBusy("signature");
    try {
      const res = await fetch("/api/profile/signature", { method: "DELETE", cache: "no-store" });
      if (res.ok) {
        setReloadKey((n) => n + 1);
        setNotice({ section: "signature", tone: "success", text: "Signature removed." });
      }
    } finally {
      setBusy(null);
    }
  };

  const onPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy("photo");
    setNotice(null);
    try {
      // Shrunk in the browser first (the server compresses again), so large phone photos upload quickly.
      const small = await compressImageFile(file, { maxEdge: 1024, type: "image/webp", quality: 0.85 });
      const data = new FormData();
      data.append("kind", "avatar");
      data.append("file", small);
      const res = await fetch("/api/uploads", { method: "POST", body: data, cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setNotice({ section: "photo", tone: "error", text: body?.error ?? "Could not upload the photo. Try again." });
        return;
      }
      setReloadKey((n) => n + 1);
      setNotice({ section: "photo", tone: "success", text: "Photo updated." });
    } catch {
      setNotice({ section: "photo", tone: "error", text: "Oops, looks like your internet is not working. Check the connection and try again." });
    } finally {
      setBusy(null);
    }
  };

  const onUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setNotice({ section: "signature", tone: "error", text: "Upload a PNG or JPEG image." });
      return;
    }
    // A signature only needs to be about 800 px wide. Shrinking it here lets a phone photo of a signature
    // be used directly; the server trims and compresses it again.
    const small = await compressImageFile(file, { maxEdge: 800, type: "image/png" });
    const result = await fileToDataUrl(small).catch(() => "");
    if (!result || result.length > MAX_SIGNATURE_CHARS * 10) {
      setNotice({ section: "signature", tone: "error", text: "That image is too large. Use a smaller photo of the signature." });
      return;
    }
    void saveSignature("UPLOADED", result);
  };

  if (loadError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-md border border-outline-variant bg-surface p-gutter-lg">
        <p className="font-title text-title-md text-on-surface">We could not load your profile.</p>
        <p className="font-body text-body-md text-on-surface-variant">{loadError}</p>
        <button type="button" onClick={() => setReloadKey((n) => n + 1)} className="rounded-sm bg-primary px-gutter-lg py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover">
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

  const msg = (section: string) => (notice?.section === section ? <Notice tone={notice.tone === "error" ? "warning" : "success"}>{notice.text}</Notice> : null);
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
          <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-sm border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low focus-within:ring-[3px] focus-within:ring-emerald/30">
            <Icon name="upload" className="text-title-md" />
            {busy === "photo" ? "Uploading…" : "Upload photo"}
            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy === "photo"} onChange={onPhoto} className="sr-only" />
          </label>
          <p className="font-body text-body-sm text-on-surface-variant sm:ml-auto">PNG, JPEG or WebP, under 2 MB.</p>
        </div>
        {msg("photo")}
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
        {msg("profile")}
        {busy === "profile" && <p className="font-body text-body-sm text-on-surface-variant">Saving…</p>}
      </Section>

      <Section
        title="Professional details"
        description={view.isDoctor ? "Printed on prescriptions and shown on your booking page." : "Only doctors have professional details."}
        onSave={view.isDoctor ? () => save("professional", {
          speciality: form.speciality,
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
                <input list="specialities" value={form.speciality} onChange={set("speciality")} className={input} />
                <datalist id="specialities">
                  {SPECIALITIES.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
                {fieldError("speciality")}
              </Field>
              <Field label="Qualifications">
                <input value={form.qualifications} onChange={set("qualifications")} className={input} />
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
            {msg("professional")}
          </>
        ) : (
          <Notice>Doctors add their speciality, registration and signature here. You can see your role above.</Notice>
        )}
      </Section>

      <Section title="Prescription signature" description="Added to prescriptions you sign. Only you can use it.">
        {!view.isDoctor ? (
          <Notice>Only doctors can add a signature.</Notice>
        ) : (
          <div className="flex flex-col gap-gutter-md">
            {view.signature && (
              <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center">
                <div className="flex h-24 w-72 items-center justify-center rounded-md border border-outline-variant bg-surface p-2">
                  {/* Signature preview from the database; a data URL, not a remote image. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={view.signature.image} alt="Your saved signature" className="max-h-full max-w-full object-contain" />
                </div>
                <div className="flex flex-col gap-1">
                  <p className="font-label text-label-lg text-on-surface">Saved signature</p>
                  <p className="font-body text-body-sm text-on-surface-variant">{view.signature.method === "DRAWN" ? "Drawn here" : "Uploaded"}</p>
                  <button type="button" onClick={removeSignature} disabled={busy === "signature"} className="w-fit font-label text-label-lg text-error underline underline-offset-4 disabled:opacity-50">
                    Remove signature
                  </button>
                </div>
              </div>
            )}

            <div role="tablist" aria-label="How to add your signature" className="flex gap-gutter-sm">
              {(["draw", "upload"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={signatureTab === t}
                  onClick={() => setSignatureTab(t)}
                  className={`rounded-full px-gutter-md py-1.5 font-label text-label-lg transition-colors duration-state-change ${
                    signatureTab === t ? "bg-primary text-on-primary" : "border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {t === "draw" ? "Draw signature" : "Upload image"}
                </button>
              ))}
            </div>

            {signatureTab === "draw" ? (
              <SignaturePad onSave={(img) => saveSignature("DRAWN", img)} saving={busy === "signature"} />
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-outline-variant bg-background px-gutter-lg py-gutter-lg text-center hover:border-emerald focus-within:border-emerald">
                  <Icon name="upload" className="text-title-lg text-primary" />
                  <span className="font-label text-label-lg text-on-surface">Choose a PNG or JPEG image</span>
                  <span className="font-body text-body-sm text-on-surface-variant">A clear signature on white paper works best. Under 250 KB.</span>
                  <input type="file" accept="image/png,image/jpeg" onChange={onUpload} disabled={busy === "signature"} className="sr-only" />
                </label>
              </div>
            )}
            {msg("signature")}
          </div>
        )}
      </Section>

      <Section
        title="Display preferences"
        description="Only affects how dates look for you."
        onSave={() => save("display", { dateFormat: form.dateFormat })}
      >
        <div className="grid grid-cols-1 gap-gutter-md xl:grid-cols-2">
          <Field label="Date format">
            <select value={form.dateFormat} onChange={set("dateFormat")} className={input}>
              {DATE_FORMATS.map((f) => (
                <option key={f} value={f}>
                  {f === "DD/MM/YYYY" ? "DD/MM/YYYY (30/11/2026)" : f === "MM/DD/YYYY" ? "MM/DD/YYYY (11/30/2026)" : "YYYY-MM-DD (2026-11-30)"}
                </option>
              ))}
            </select>
            {fieldError("dateFormat")}
          </Field>
        </div>
        <Notice>Your time zone is set from the clock in the top bar.</Notice>
        {msg("display")}
      </Section>
    </>
  );
}
