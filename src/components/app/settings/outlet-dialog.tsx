"use client";

import { useState, type FormEvent } from "react";
import { Icon } from "../ui";
import { Field, input } from "./settings-ui";
import OpeningHoursEditor from "./opening-hours-editor";
import LocationMap from "@/components/onboarding/location-map";
import { addressFormatFor, type AddressFieldKey } from "@/lib/address";
import { COUNTRY_OPTIONS } from "@/lib/phone";
import { lookupPostalCode } from "@/lib/postal-lookup";
import { outletRecord, validateOutlet, type OutletErrors, type OutletInput, type OutletRow } from "@/lib/outlet-form";
import { defaultHours } from "@/lib/opening-hours";

const EMPTY_HOURS = defaultHours([1, 2, 3, 4, 5, 6]);

function fromRow(o: OutletRow | null): OutletInput {
  if (!o) {
    return {
      name: "", branch: "", sessionLabel: "", countryCode: "IN",
      line1: "", line2: "", city: "", region: "", postalCode: "",
      latitude: null, longitude: null, openingHours: EMPTY_HOURS,
    };
  }
  return {
    name: o.name, branch: o.branch, sessionLabel: o.sessionLabel, countryCode: o.countryCode ?? "IN",
    line1: o.line1, line2: o.line2, city: o.city, region: o.region, postalCode: o.postalCode,
    latitude: o.latitude, longitude: o.longitude, openingHours: o.openingHours,
  };
}

const FIELD_ORDER: (keyof OutletInput)[] = ["name", "branch", "countryCode", "postalCode", "line1", "city", "region", "openingHours"];

/**
 * Add or edit a location. The address asks for the parts that suit the chosen country, the postal code
 * can fill in the city and state, and the map pin and opening hours are set here too.
 */
export default function OutletDialog({
  outlet,
  onClose,
  onSaved,
}: {
  outlet: OutletRow | null;
  onClose: () => void;
  onSaved: (saved: OutletRow, message: string) => void;
}) {
  const [values, setValues] = useState<OutletInput>(() => fromRow(outlet));
  const [errors, setErrors] = useState<OutletErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const [postalNote, setPostalNote] = useState<string | null>(null);

  const fields = addressFormatFor(values.countryCode).fields;

  const set = <K extends keyof OutletInput>(key: K, value: OutletInput[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key as string]) setErrors((e) => ({ ...e, [key as string]: "" }));
  };

  const setPart = (key: AddressFieldKey, value: string) => set(key, value);

  const changeCountry = (code: string) => {
    setValues((v) => ({ ...v, countryCode: code, region: "", postalCode: "" }));
  };

  // Fill empty city and state from the postal code, once the person leaves the field.
  const onPostalBlur = async () => {
    const code = values.postalCode.trim();
    const country = values.countryCode;
    const spec = fields.find((f) => f.key === "postalCode");
    if (code.length < 3 || (spec?.pattern && !spec.pattern.test(code))) return;
    setPostalNote("Looking up this postal code…");
    const found = await lookupPostalCode(country, code);
    setValues((v) => {
      if (v.countryCode !== country || v.postalCode.trim() !== code) return v;
      return {
        ...v,
        city: v.city.trim() ? v.city : found?.city ?? v.city,
        region: v.region ? v.region : found?.region ?? v.region,
      };
    });
    setErrors((e) => ({ ...e, city: found?.city ? "" : e.city, region: found?.region ? "" : e.region }));
    setPostalNote(found && (found.city || found.region) ? "City and state filled from the postal code. Check them." : "We could not find this postal code. Enter the city and state yourself.");
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateOutlet(values);
    setErrors(found);
    setServerError(null);
    if (Object.keys(found).length > 0) {
      const first = FIELD_ORDER.find((k) => found[k as string]);
      if (first) requestAnimationFrame(() => document.getElementById(`outlet-${first}`)?.focus());
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(outlet ? `/api/outlets/${outlet.id}` : "/api/outlets", {
        method: outlet ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        if (body?.fieldErrors) setErrors(body.fieldErrors);
        setServerError(body?.error ?? "Could not save the location. Try again.");
        return;
      }
      onSaved(body as OutletRow, outlet ? `Saved ${body.branch}.` : `Added ${body.branch}. Set each doctor's hours in Appointments.`);
    } catch {
      setServerError("Oops, looks like your internet is not working. Check the connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const err = (k: string) => errors[k] || undefined;
  const errText = (k: string) => (errors[k] ? <span className="font-body text-body-sm font-normal text-error">{errors[k]}</span> : null);
  const preview = outletRecord(values).address;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-on-surface/50 sm:items-center sm:p-gutter-md">
      <div role="dialog" aria-modal="true" aria-labelledby="outlet-dialog-title" className="saas-shadow flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-xl border border-outline-variant bg-surface sm:rounded-xl">
        <div className="flex items-start justify-between gap-gutter-md border-b border-outline-variant px-gutter-lg py-gutter-md">
          <div>
            <h2 id="outlet-dialog-title" className="font-headline text-headline-md text-on-surface">{outlet ? "Edit location" : "Add a location"}</h2>
            <p className="mt-1 font-body text-body-sm text-on-surface-variant">Each branch, clinic or hospital site is a location.</p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Close" className="inline-flex h-9 w-9 items-center justify-center rounded-sm bg-surface-container-low text-on-surface hover:bg-surface-container disabled:opacity-50">
            <Icon name="close" className="text-title-md" />
          </button>
        </div>

        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-col gap-gutter-lg overflow-y-auto p-gutter-lg">
            <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
              <Field label="Name patients see">
                <input id="outlet-name" value={values.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Sanjeevani Health" className={input} />
                {errText("name")}
              </Field>
              <Field label="Branch">
                <input id="outlet-branch" value={values.branch} onChange={(e) => set("branch", e.target.value)} placeholder="e.g. City Centre" className={input} />
                {errText("branch")}
              </Field>
            </div>
            <Field label="Session name (optional)" hint="Shown in the sidebar, for example Evening OPD.">
              <input value={values.sessionLabel} onChange={(e) => set("sessionLabel", e.target.value)} className={input} />
              {errText("sessionLabel")}
            </Field>

            <div className="flex flex-col gap-gutter-md rounded-md border border-outline-variant bg-background p-gutter-md">
              <h3 className="font-label text-label-lg text-on-surface">Address</h3>
              <Field label="Country">
                <select id="outlet-countryCode" value={values.countryCode} onChange={(e) => changeCountry(e.target.value)} className={input}>
                  {COUNTRY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.name}
                    </option>
                  ))}
                </select>
                {errText("countryCode")}
              </Field>
              {fields.map((spec) => {
                const key = spec.key;
                const isPostal = key === "postalCode";
                const label = spec.label;
                const error = err(key);
                return (
                  <Field
                    key={key}
                    label={label}
                    hint={isPostal && spec.placeholder ? `For example ${spec.placeholder}. City and state fill in automatically.` : undefined}
                  >
                    {spec.options ? (
                      <select id={`outlet-${key}`} value={values[key]} onChange={(e) => setPart(key, e.target.value)} className={input}>
                        <option value="">Choose one</option>
                        {spec.options.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id={`outlet-${key}`}
                        value={values[key]}
                        placeholder={spec.placeholder}
                        maxLength={spec.maxLength}
                        onChange={(e) => setPart(key, e.target.value)}
                        onBlur={isPostal ? onPostalBlur : undefined}
                        className={input}
                        aria-invalid={error ? true : undefined}
                      />
                    )}
                    {isPostal && postalNote && <span className="font-body text-body-sm font-normal text-on-surface-variant">{postalNote}</span>}
                    {errText(key)}
                  </Field>
                );
              })}
              <p className="font-body text-body-sm text-on-surface-variant">Shown to patients as: {preview || "…"}</p>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <p className="font-label text-label-lg text-on-surface">Pin on the map (optional)</p>
                {values.latitude !== null && (
                  <button type="button" onClick={() => { set("latitude", null); set("longitude", null); }} className="font-label text-label-md text-on-surface-variant underline underline-offset-4">
                    Remove pin
                  </button>
                )}
              </div>
              <LocationMap
                latitude={values.latitude}
                longitude={values.longitude}
                onPin={(lat, lng) => setValues((v) => ({ ...v, latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)) }))}
                focusRequest={focusRequest}
              />
              <button type="button" onClick={() => setFocusRequest((n) => n + 1)} className="w-fit font-label text-label-md text-primary underline underline-offset-4">
                Centre the map on the pin
              </button>
              {errors.latitude && <span className="font-body text-body-sm text-error">{errors.latitude}</span>}
            </div>

            <OpeningHoursEditor value={values.openingHours} onChange={(v) => set("openingHours", v)} error={errors.openingHours} />

            {serverError && (
              <p role="alert" className="rounded-sm bg-error-container px-gutter-md py-2 font-body text-body-sm text-on-error-container">
                {serverError}
              </p>
            )}
          </div>

          <div className="flex flex-col-reverse gap-gutter-sm border-t border-outline-variant bg-background px-gutter-lg py-gutter-md sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} disabled={saving} className="rounded-sm px-gutter-md py-2.5 font-label text-label-lg text-on-surface-variant hover:text-on-surface disabled:opacity-50">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-sm bg-primary px-gutter-xl py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover disabled:opacity-60">
              {saving ? "Saving…" : outlet ? "Save location" : "Add location"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
