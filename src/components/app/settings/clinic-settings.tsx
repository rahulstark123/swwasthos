"use client";

import { useState, type ChangeEvent } from "react";
import { Icon } from "../ui";
import { Field, input, Notice, Section, Toggle } from "./settings-ui";
import { CLINIC_SLUG } from "@/lib/booking-data";

export default function ClinicSettings() {
  const [logo, setLogo] = useState<string | null>(null);
  const [c, setC] = useState({
    name: "Sanjeevani Clinic",
    legalName: "Sanjeevani Healthcare Pvt. Ltd.",
    licence: "CL-2019-00731",
    taxId: "",
    email: "hello@sanjeevani.example",
    phone: "+44 20 7946 0000",
    website: "https://sanjeevani.example",
    address: "12 Park Street",
    currency: "INR",
    slug: CLINIC_SLUG,
  });
  const [lh, setLh] = useState({ showLogo: true, header: "Sanjeevani Clinic · 12 Park Street", footer: "For emergencies call your local emergency number. Not valid for controlled medicines without a stamp.", signature: true, qr: false });
  const set = (k: keyof typeof c) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setC({ ...c, [k]: e.target.value });

  const onLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (logo) URL.revokeObjectURL(logo);
    setLogo(URL.createObjectURL(f));
    e.target.value = "";
  };

  const slugOk = /^[a-z0-9-]{3,40}$/.test(c.slug);

  return (
    <>
      <Section title="Clinic details" description="Your organisation. Outlets are managed separately." onSave={() => {}}>
        <div className="flex items-center gap-gutter-md">
          <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-md border border-outline-variant bg-background">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element -- local preview of an unsaved upload
              <img src={logo} alt="Clinic logo" className="h-full w-full object-contain" />
            ) : (
              <Icon name="local_hospital" className="text-headline-md text-primary" />
            )}
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-sm border border-outline-variant px-gutter-md py-2 font-label text-label-lg text-on-surface hover:bg-surface-container-low focus-within:ring-[3px] focus-within:ring-emerald/30">
            <Icon name="upload" className="text-title-md" />
            Upload logo
            <input type="file" accept="image/png,image/jpeg,image/svg+xml" onChange={onLogo} className="sr-only" />
          </label>
        </div>
        <div className="grid grid-cols-1 gap-gutter-md xl:grid-cols-2">
          <Field label="Clinic name" hint="Shown to patients.">
            <input value={c.name} onChange={set("name")} className={input} />
          </Field>
          <Field label="Legal name" hint="Printed on invoices.">
            <input value={c.legalName} onChange={set("legalName")} className={input} />
          </Field>
          <Field label="Clinic registration or licence number">
            <input value={c.licence} onChange={set("licence")} className={input} />
          </Field>
          <Field label="Tax ID (optional)" hint="For example GST, VAT or EIN, if your clinic charges tax.">
            <input value={c.taxId} onChange={set("taxId")} placeholder="Not set" className={input} />
          </Field>
          <Field label="Contact email">
            <input type="email" value={c.email} onChange={set("email")} className={input} />
          </Field>
          <Field label="Contact phone">
            <input type="tel" value={c.phone} onChange={set("phone")} className={input} />
          </Field>
          <Field label="Website (optional)">
            <input type="url" value={c.website} onChange={set("website")} className={input} />
          </Field>
          <Field label="Registered address">
            <input value={c.address} onChange={set("address")} className={input} />
          </Field>
        </div>
      </Section>

      <Section title="Money and booking page" onSave={() => {}}>
        <div className="grid grid-cols-1 gap-gutter-md xl:grid-cols-2">
          <Field label="Currency" hint="Used on bills, the booking page and reports.">
            <select value={c.currency} onChange={set("currency")} className={input}>
              <option value="INR">Indian rupee (₹)</option>
              <option value="USD">US dollar ($)</option>
              <option value="EUR">Euro (€)</option>
              <option value="GBP">British pound (£)</option>
              <option value="AED">UAE dirham (AED)</option>
            </select>
          </Field>
          <Field label="Booking page address" hint={slugOk ? "Lowercase letters, numbers and hyphens." : "Use 3–40 lowercase letters, numbers or hyphens."}>
            <span className={`flex items-center rounded-sm border bg-surface focus-within:border-emerald focus-within:ring-[3px] focus-within:ring-emerald/20 ${slugOk ? "border-outline" : "border-error"}`}>
              <span className="whitespace-nowrap pl-gutter-md font-mono text-mono-md text-on-surface-variant">…/book/</span>
              <input value={c.slug} onChange={(e) => setC({ ...c, slug: e.target.value.toLowerCase() })} className="w-full border-0 bg-transparent py-2.5 pr-gutter-md font-mono text-mono-md text-on-surface focus:outline-none focus:ring-0" />
            </span>
          </Field>
        </div>
        {c.currency !== "INR" && <Notice tone="warning">The sample data still shows amounts in ₹. Your currency applies to real bills once billing is connected.</Notice>}
      </Section>

      <Section title="Prescription letterhead" description="How printed and PDF prescriptions look." onSave={() => {}}>
        <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
          <div className="flex flex-col gap-gutter-md">
            <Toggle checked={lh.showLogo} onChange={(v) => setLh({ ...lh, showLogo: v })} label="Show clinic logo" />
            <Toggle checked={lh.signature} onChange={(v) => setLh({ ...lh, signature: v })} label="Add the doctor's signature" description="Only on prescriptions the doctor has signed." />
            <Toggle checked={lh.qr} onChange={(v) => setLh({ ...lh, qr: v })} label="Add a verification QR code" description="Lets a pharmacy check the prescription is genuine." />
            <Field label="Header line">
              <input value={lh.header} onChange={(e) => setLh({ ...lh, header: e.target.value })} className={input} />
            </Field>
            <Field label="Footer note">
              <textarea rows={3} value={lh.footer} onChange={(e) => setLh({ ...lh, footer: e.target.value })} className={`${input} resize-y`} />
            </Field>
          </div>

          {/* Live preview */}
          <div aria-label="Letterhead preview" className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-white p-gutter-lg text-[#172522] shadow-sm">
            <div className="flex items-center justify-between border-b-2 border-primary pb-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                {lh.showLogo &&
                  (logo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- local preview of an unsaved upload
                    <img src={logo} alt="" className="h-8 w-8 object-contain" />
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-sm bg-primary text-on-primary">
                      <Icon name="local_hospital" className="text-title-md" />
                    </span>
                  ))}
                <div>
                  <p className="font-title text-title-md">{c.name}</p>
                  <p className="font-body text-body-sm text-on-surface-variant">{lh.header}</p>
                </div>
              </div>
              {lh.qr && <Icon name="qr_code_2" className="text-headline-md text-on-surface" />}
            </div>
            <p className="font-label text-label-md">Dr. Anil Sharma · MBBS, MD (General Medicine) · Reg. REG-2011-48213</p>
            <p className="font-body text-body-sm text-on-surface-variant">Patient: Aarav Patel · 34 y · Male · 30 Nov 2026</p>
            <p className="pt-gutter-sm font-headline text-title-lg">℞</p>
            <p className="font-body text-body-md">1. Telmisartan 40 mg — 1-0-0, after breakfast, 30 days</p>
            <div className="mt-auto flex items-end justify-between pt-gutter-lg">
              <p className="max-w-[70%] font-body text-[11px] leading-snug text-on-surface-variant">{lh.footer}</p>
              {lh.signature && <p className="font-body text-body-sm italic text-on-surface-variant">Signed ✓</p>}
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
