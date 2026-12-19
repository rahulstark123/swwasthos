"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import AuthTransition from "@/components/auth/auth-transition";
import { completeClinicOnboarding } from "@/lib/onboarding/actions";
import {
  DEPARTMENTS,
  FACILITY_TYPES,
  OTHER_DEPARTMENT,
  OTHER_SPECIALITY,
  SPECIALITY_GROUPS,
  validateClinicStep,
  type ClinicOnboardingInput,
  type ClinicStepId,
  type Errors,
} from "@/lib/onboarding/validation";
import { COUNTRY_OPTIONS, countryName, displayPhone, isCountry, toE164 } from "@/lib/phone";
import { TIME_ZONE_OPTIONS } from "@/lib/timezones";
import { addressFormatFor, formatAddress, partsFromMap, type AddressFieldKey } from "@/lib/address";
import { Field, PhoneField, StepFrame, SummaryRow, a11y, textInput, type StepInfo } from "./ui";
import { FieldError } from "@/components/auth/auth-shell";
import { DEFAULT_SESSION, MAX_SESSIONS_PER_DAY, WEEK, summarizeHours, type OpeningHours, type TimeRange } from "@/lib/opening-hours";
import LocationMap from "./location-map";
import { lookupPostalCode } from "@/lib/postal-lookup";
import { useToast } from "@/components/toast";

/** Form field names for each part of the location address. */
const ADDRESS_KEYS = {
  line1: "outletLine1",
  line2: "outletLine2",
  city: "outletCity",
  region: "outletRegion",
  postalCode: "outletPostalCode",
} as const satisfies Record<AddressFieldKey, keyof ClinicOnboardingInput>;

type AddressInputKey = (typeof ADDRESS_KEYS)[AddressFieldKey];

const outletPartsOf = (v: ClinicOnboardingInput) => ({
  line1: v.outletLine1,
  line2: v.outletLine2,
  city: v.outletCity,
  region: v.outletRegion,
  postalCode: v.outletPostalCode,
});

const buttonClass =
  "inline-flex items-center gap-2 rounded-full border border-outline-variant bg-surface px-gutter-md py-2 font-label text-label-lg text-on-surface hover:border-outline disabled:opacity-50";

const selectClass = (error?: string) => textInput(error, "appearance-none");

/**
 * Clinic setup. Owners and doctors answer the professional questions; reception and admin staff
 * answer a short set about their role. Nothing is saved until the final step.
 */
export default function ClinicOnboarding({ role, initial }: { role: string; initial: ClinicOnboardingInput }) {
  const isDoctor = role === "OWNER" || role === "DOCTOR";

  const steps: StepInfo[] = [
    { id: "clinic", title: "Your clinic", description: "The details patients and your team will see." },
    { id: "outlet", title: "Your first location", description: "Where patients visit, and when it is open. You can add more locations later." },
    isDoctor
      ? {
          id: "doctor",
          title: "Your professional details",
          description: "These appear on your prescriptions. The Rasim Labs team checks your registration before it is marked verified.",
        }
      : { id: "staff", title: "Your role", description: "Which team you work in. You can change this later under Staff." },
    { id: "review", title: "Review and finish", description: "Check the details once. You can change any of them later in Settings." },
  ];

  const [index, setIndex] = useState(0);
  const [values, setValues] = useState<ClinicOnboardingInput>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  // Progress text while the map is busy (for example "Finding your location…"). Outcomes are toasts.
  const [mapBusy, setMapBusy] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState(0);

  const current = steps[index].id as ClinicStepId | "review";

  const set = <K extends keyof ClinicOnboardingInput>(key: K, value: ClinicOnboardingInput[K]) => {
    const next = { ...values, [key]: value };
    setValues(next);
    // Once a problem is showing, re-check the step as each answer is fixed.
    if (current !== "review" && Object.keys(errors).length > 0) setErrors(validateClinicStep(current, next));
  };


  const focusFirst = (found: Errors) => {
    const key = Object.keys(found)[0];
    requestAnimationFrame(() => document.getElementById(key)?.focus());
  };

  const goTo = (i: number) => {
    setErrors({});
    setIndex(i);
  };

  const finish = () => {
    // Check every step again before saving, and jump back to the first one with a problem.
    const badIndex = steps.findIndex((s) => s.id !== "review" && Object.keys(validateClinicStep(s.id as ClinicStepId, values)).length > 0);
    if (badIndex >= 0) {
      const found = validateClinicStep(steps[badIndex].id as ClinicStepId, values);
      goTo(badIndex);
      setErrors(found);
      focusFirst(found);
      return;
    }
    startTransition(async () => {
      const result = await completeClinicOnboarding(values);
      // On success the action redirects, so a result only comes back when something needs fixing.
      if (!result) return;
      if (result.errors) {
        const i = steps.findIndex((s) => s.id !== "review" && Object.keys(validateClinicStep(s.id as ClinicStepId, values)).length > 0);
        if (i >= 0) setIndex(i);
        setErrors(result.errors);
        toast.error("Some details need fixing. Check the highlighted fields.");
      } else if (result.error) {
        toast.error(result.error);
      }
    });
  };

  const next = () => {
    if (current === "review") return finish();
    const found = validateClinicStep(current, values);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      focusFirst(found);
      return;
    }
    goTo(index + 1);
  };

  // ── Location: country, country-specific address, and the map pin ──

  const pinned = values.outletLatitude !== "" && values.outletLongitude !== "";
  const pinLat = pinned ? Number(values.outletLatitude) : null;
  const pinLng = pinned ? Number(values.outletLongitude) : null;

  const setPin = (lat: number, lng: number) => {
    setValues((v) => ({ ...v, outletLatitude: lat.toFixed(6), outletLongitude: lng.toFixed(6) }));
    setMapBusy(null);
  };

  const clearPin = () => {
    setValues((v) => ({ ...v, outletLatitude: "", outletLongitude: "" }));
    toast.success("Pin removed.");
  };

  const setAddressPart = (key: AddressInputKey, value: string) => set(key, value);

  const changeCountry = (code: string) => {
    // Region and postal code belong to one country, so they are cleared when the country changes.
    const next = { ...values, outletCountry: code, outletRegion: "", outletPostalCode: "" };
    setValues(next);
    if (Object.keys(errors).length > 0) setErrors(validateClinicStep("outlet", next));
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error("This browser can't share its location. Click the map to place the pin.");
      return;
    }
    setMapBusy("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPin(pos.coords.latitude, pos.coords.longitude);
        setFocusRequest((n) => n + 1);
        toast.success("Pin set to your location. Drag it to adjust.");
      },
      () => {
        setMapBusy(null);
        toast.error("Location access was not allowed. Click the map to place the pin instead.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const fillFromPin = async () => {
    setMapBusy("Looking up the address for this pin…");
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${values.outletLatitude}&lon=${values.outletLongitude}`;
      const res = await fetch(url, { headers: { "Accept-Language": "en" } });
      if (!res.ok) throw new Error(`Lookup failed: ${res.status}`);
      const data = (await res.json()) as { address?: Record<string, string> };
      const addr = data.address ?? {};
      const detected = addr.country_code?.toUpperCase();
      const country = detected && isCountry(detected) ? detected : values.outletCountry;
      const parts = partsFromMap(country, addr);
      setValues((v) => {
        const sameCountry = country === v.outletCountry;
        const pick = (value: string | undefined, previous: string) => value ?? (sameCountry ? previous : "");
        return {
          ...v,
          outletCountry: country,
          outletLine1: pick(parts.line1, v.outletLine1),
          outletLine2: pick(parts.line2, v.outletLine2),
          outletCity: pick(parts.city, v.outletCity),
          outletRegion: pick(parts.region, v.outletRegion),
          outletPostalCode: pick(parts.postalCode, v.outletPostalCode),
        };
      });
      setMapBusy(null);
      toast.success("Address filled from the pin. Check each field before you continue.");
    } catch {
      setMapBusy(null);
      toast.error("Couldn't look up that pin. Type the address in instead.");
    }
  };

  const addressFormat = addressFormatFor(values.outletCountry);

  // Postal code lookup: runs when the person leaves the postal code field.
  // Progress text shown in place of the postal code hint while a lookup runs. The result is a toast.
  const [postalBusy, setPostalBusy] = useState<string | null>(null);
  const lookupRun = useRef(0);

  const onPostalBlur = async () => {
    const country = values.outletCountry;
    const code = values.outletPostalCode.trim();
    const spec = addressFormatFor(country).fields.find((f) => f.key === "postalCode");
    if (code.length < 3 || (spec?.pattern && !spec.pattern.test(code))) return;
    const run = ++lookupRun.current;
    setPostalBusy("Looking up this postal code…");
    const found = await lookupPostalCode(country, code);
    if (run !== lookupRun.current) return; // a newer lookup has started
    setPostalBusy(null);
    if (!found || (!found.city && !found.region)) {
      toast.error("We couldn't find this postal code. Enter the city and state yourself.");
      return;
    }
    // Only fill fields that are still empty, so anything the person typed is kept.
    setValues((v) => {
      if (v.outletCountry !== country || v.outletPostalCode.trim() !== code) return v;
      return {
        ...v,
        outletCity: v.outletCity.trim() ? v.outletCity : found.city ?? v.outletCity,
        outletRegion: v.outletRegion ? v.outletRegion : found.region ?? v.outletRegion,
      };
    });
    toast.success("City and state filled from the postal code. Check them before you continue.");
  };

  const outletAddressFields = () => (
    <div className="flex flex-col gap-gutter-lg">
      <Field
        id="outletCountry"
        label="Country"
        hint="Starts with the country you chose for the clinic phone. Change it if this location is elsewhere."
        error={errors.outletCountry}
      >
        <select value={values.outletCountry} onChange={(e) => changeCountry(e.target.value)} className={textInput(errors.outletCountry, "appearance-none")} {...a11y("outletCountry", errors.outletCountry)}>
          {COUNTRY_OPTIONS.map((c) => (
            <option key={c.code} value={c.code}>
              {c.flag} {c.name}
            </option>
          ))}
        </select>
      </Field>

      <div className="flex flex-col gap-gutter-sm">
        <p className="font-label text-label-lg text-on-surface">Pin on the map (optional)</p>
        <LocationMap latitude={pinLat} longitude={pinLng} onPin={setPin} focusRequest={focusRequest} />
        <div className="flex flex-wrap gap-gutter-sm">
          <button type="button" onClick={useMyLocation} className={buttonClass}>
            Use my current location
          </button>
          <button type="button" onClick={fillFromPin} disabled={!pinned} className={buttonClass}>
            Fill address from pin
          </button>
          {pinned && (
            <button type="button" onClick={clearPin} className={buttonClass}>
              Remove pin
            </button>
          )}
        </div>
        {mapBusy ? (
          <p role="status" className="font-body text-body-sm text-on-surface-variant">
            {mapBusy}
          </p>
        ) : (
          <p className="font-body text-body-sm text-on-surface-variant">
            You can skip the map and type the address below. The pin helps patients find you.
          </p>
        )}
      </div>

      {addressFormat.fields.map((spec) => {
        const key = ADDRESS_KEYS[spec.key];
        const error = errors[key];
        const value = values[key];
        if (spec.options) {
          return (
            <Field key={key} id={key} label={spec.label} error={error}>
              <select value={value} onChange={(e) => setAddressPart(key, e.target.value)} className={textInput(error, "appearance-none")} {...a11y(key, error)}>
                <option value="" disabled>
                  Choose one
                </option>
                {spec.options.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </Field>
          );
        }
        const isPostal = spec.key === "postalCode";
        return (
          <Field
            key={key}
            id={key}
            label={spec.label}
            hint={isPostal ? postalBusy ?? (spec.placeholder ? `For example ${spec.placeholder}. City and state fill in automatically.` : undefined) : spec.placeholder ? `For example ${spec.placeholder}` : undefined}
            error={error}
          >
            <input
              type="text"
              value={value}
              placeholder={spec.placeholder}
              maxLength={spec.maxLength}
              autoComplete={spec.key === "line1" ? "address-line1" : spec.key === "postalCode" ? "postal-code" : undefined}
              onChange={(e) => setAddressPart(key, e.target.value)}
              onBlur={isPostal ? onPostalBlur : undefined}
              className={textInput(error)}
              {...a11y(key, error)}
            />
          </Field>
        );
      })}
    </div>
  );

  // ── Opening hours: a timetable per weekday, with up to two sessions a day ──

  const timeClass =
    "w-36 rounded-sm border border-outline bg-surface px-gutter-sm py-2 font-body text-body-md text-on-surface focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";

  const setDay = (day: number, sessions: TimeRange[]) => {
    const next: OpeningHours = { ...values.openingHours };
    if (sessions.length) next[String(day)] = sessions;
    else delete next[String(day)];
    set("openingHours", next);
  };

  const updateSession = (day: number, index: number, patch: Partial<TimeRange>) => {
    const sessions = (values.openingHours[String(day)] ?? []).map((s, i) => (i === index ? { ...s, ...patch } : s));
    setDay(day, sessions);
  };

  const hoursFields = () => (
    <fieldset
      id="openingHours"
      tabIndex={-1}
      aria-invalid={errors.openingHours ? true : undefined}
      aria-describedby={errors.openingHours ? "openingHours-error" : undefined}
      className="flex flex-col gap-2"
    >
      <legend className={`mb-1 font-label text-label-lg ${errors.openingHours ? "text-error" : "text-on-surface"}`}>Opening hours</legend>
      <p className="font-body text-body-sm text-on-surface-variant">
        Switch on the days you are open and set the times. Add a second time for a lunch break. Patients see this on your booking page.
      </p>
      <ul className="flex flex-col gap-2">
        {WEEK.map((d) => {
          const sessions = values.openingHours[String(d.n)] ?? [];
          const open = sessions.length > 0;
          return (
            <li key={d.n} className={`rounded-md border p-gutter-md ${open ? "border-outline-variant bg-surface" : "border-outline-variant bg-background"}`}>
              <div className="flex items-center justify-between gap-gutter-sm">
                <label className="flex cursor-pointer items-center gap-gutter-sm font-label text-label-lg text-on-surface">
                  <input
                    type="checkbox"
                    checked={open}
                    onChange={(e) => setDay(d.n, e.target.checked ? [{ ...DEFAULT_SESSION }] : [])}
                    className="h-4 w-4 rounded-sm border-outline text-primary focus:ring-[3px] focus:ring-emerald/20"
                  />
                  {d.name}
                </label>
                {!open && <span className="font-body text-body-sm text-on-surface-variant">Closed</span>}
              </div>
              {open && (
                <div className="mt-2 flex flex-col gap-2">
                  {sessions.map((session, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2">
                      <input
                        type="time"
                        aria-label={`${d.name}, session ${i + 1}: opens at`}
                        value={session.from}
                        onChange={(e) => updateSession(d.n, i, { from: e.target.value })}
                        className={timeClass}
                      />
                      <span className="font-body text-body-sm text-on-surface-variant">to</span>
                      <input
                        type="time"
                        aria-label={`${d.name}, session ${i + 1}: closes at`}
                        value={session.to}
                        onChange={(e) => updateSession(d.n, i, { to: e.target.value })}
                        className={timeClass}
                      />
                      {sessions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setDay(d.n, sessions.filter((_, j) => j !== i))}
                          className="font-label text-label-md text-on-surface-variant hover:text-error"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                  {sessions.length < MAX_SESSIONS_PER_DAY && (
                    <button
                      type="button"
                      onClick={() => setDay(d.n, [...sessions, { from: "17:00", to: "20:00" }])}
                      className="self-start font-label text-label-md text-primary hover:underline"
                    >
                      + Add a second time
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <FieldError id="openingHours-error" message={errors.openingHours} />
    </fieldset>
  );

  let body: ReactNode;

  if (current === "clinic") {
    body = (
      <>
        <Field id="clinicName" label="Clinic or hospital name" error={errors.clinicName}>
          <input type="text" autoComplete="organization" value={values.clinicName} onChange={(e) => set("clinicName", e.target.value)} className={textInput(errors.clinicName)} {...a11y("clinicName", errors.clinicName)} />
        </Field>
        <Field id="facilityType" label="Type of facility" error={errors.facilityType}>
          <select value={values.facilityType} onChange={(e) => set("facilityType", e.target.value)} className={selectClass(errors.facilityType)} {...a11y("facilityType", errors.facilityType)}>
            <option value="" disabled>
              Choose one
            </option>
            {FACILITY_TYPES.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </Field>
        <PhoneField
          id="clinicPhone"
          label="Clinic phone number"
          hint="Patients can call this number. Choose your country, then type the number as you would dial it locally."
          country={values.clinicPhoneCountry}
          national={values.clinicPhone}
          onCountry={(code) => set("clinicPhoneCountry", code)}
          onNational={(v) => set("clinicPhone", v)}
          error={errors.clinicPhone}
        />
        <Field id="clinicAddress" label="Clinic address" error={errors.clinicAddress}>
          <textarea rows={3} value={values.clinicAddress} onChange={(e) => set("clinicAddress", e.target.value)} className={`${textInput(errors.clinicAddress)} resize-y`} {...a11y("clinicAddress", errors.clinicAddress)} />
        </Field>
        <Field id="timeZone" label="Time zone" hint="Choose your country or city. Used for appointment times and reports." error={errors.timeZone}>
          <select value={values.timeZone} onChange={(e) => set("timeZone", e.target.value)} className={selectClass(errors.timeZone)} {...a11y("timeZone", errors.timeZone)}>
            {TIME_ZONE_OPTIONS.map((z) => (
              <option key={z.value} value={z.value}>
                {z.label}
              </option>
            ))}
          </select>
        </Field>
      </>
    );
  } else if (current === "outlet") {
    body = (
      <>
        <Field id="outletName" label="Name patients will see" hint="For example, Sanjeevani Clinic, Park Street branch." error={errors.outletName}>
          <input type="text" value={values.outletName} onChange={(e) => set("outletName", e.target.value)} className={textInput(errors.outletName)} {...a11y("outletName", errors.outletName)} />
        </Field>
        {outletAddressFields()}
        {hoursFields()}
      </>
    );
  } else if (current === "doctor") {
    body = (
      <>
        <Field id="speciality" label="Speciality" error={errors.speciality}>
          <select value={values.speciality} onChange={(e) => set("speciality", e.target.value)} className={selectClass(errors.speciality)} {...a11y("speciality", errors.speciality)}>
            <option value="" disabled>
              Choose your speciality
            </option>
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
        </Field>
        {values.speciality === OTHER_SPECIALITY && (
          <Field id="specialityOther" label="Describe your speciality" hint="Tell us in a few words, for example Sports and exercise medicine." error={errors.specialityOther}>
            <input type="text" value={values.specialityOther} onChange={(e) => set("specialityOther", e.target.value)} className={textInput(errors.specialityOther)} {...a11y("specialityOther", errors.specialityOther)} />
          </Field>
        )}
        <Field id="qualifications" label="Qualifications" hint="For example, MBBS, MD (General Medicine)." error={errors.qualifications}>
          <input type="text" value={values.qualifications} onChange={(e) => set("qualifications", e.target.value)} className={textInput(errors.qualifications)} {...a11y("qualifications", errors.qualifications)} />
        </Field>
        <Field id="registrationNumber" label="Medical registration number" hint="As printed on your registration certificate." error={errors.registrationNumber}>
          <input type="text" value={values.registrationNumber} onChange={(e) => set("registrationNumber", e.target.value)} className={textInput(errors.registrationNumber)} {...a11y("registrationNumber", errors.registrationNumber)} />
        </Field>
        <Field id="registeringBody" label="Registering council or body" hint="For example, your State Medical Council." error={errors.registeringBody}>
          <input type="text" value={values.registeringBody} onChange={(e) => set("registeringBody", e.target.value)} className={textInput(errors.registeringBody)} {...a11y("registeringBody", errors.registeringBody)} />
        </Field>
        <Field id="yearsExperience" label="Years in practice" error={errors.yearsExperience}>
          <input type="text" inputMode="numeric" value={values.yearsExperience} onChange={(e) => set("yearsExperience", e.target.value)} className={textInput(errors.yearsExperience)} {...a11y("yearsExperience", errors.yearsExperience)} />
        </Field>
      </>
    );
  } else if (current === "staff") {
    body = (
      <>
      <Field id="department" label="Your department" error={errors.department}>
        <select value={values.department} onChange={(e) => set("department", e.target.value)} className={selectClass(errors.department)} {...a11y("department", errors.department)}>
          <option value="" disabled>
            Choose your department
          </option>
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </Field>
      {values.department === OTHER_DEPARTMENT && (
        <Field id="departmentOther" label="Describe your department" error={errors.departmentOther}>
          <input type="text" value={values.departmentOther} onChange={(e) => set("departmentOther", e.target.value)} className={textInput(errors.departmentOther)} {...a11y("departmentOther", errors.departmentOther)} />
        </Field>
      )}
      </>
    );
  } else {
    const facility = FACILITY_TYPES.find((f) => f.value === values.facilityType)?.label ?? "";
    body = (
      <dl className="flex flex-col rounded-md border border-outline-variant bg-background px-gutter-lg">
        <SummaryRow label="Clinic" value={values.clinicName} />
        <SummaryRow label="Facility type" value={facility} />
        <SummaryRow label="Clinic phone" value={displayPhone(toE164(values.clinicPhoneCountry, values.clinicPhone))} />
        <SummaryRow label="Clinic address" value={values.clinicAddress} />
        <SummaryRow label="Time zone" value={TIME_ZONE_OPTIONS.find((z) => z.value === values.timeZone)?.label ?? values.timeZone} />
        <SummaryRow label="Location name" value={values.outletName} />
        <SummaryRow label="Location address" value={formatAddress(countryName(values.outletCountry), outletPartsOf(values))} />
        <SummaryRow label="Map pin" value={pinned ? `${values.outletLatitude}, ${values.outletLongitude}` : ""} />
        <SummaryRow label="Opening hours" value={summarizeHours(values.openingHours)} />
        {isDoctor ? (
          <>
            <SummaryRow label="Speciality" value={values.speciality === OTHER_SPECIALITY ? values.specialityOther : values.speciality} />
            <SummaryRow label="Qualifications" value={values.qualifications} />
            <SummaryRow label="Registration number" value={values.registrationNumber} />
            <SummaryRow label="Registering body" value={values.registeringBody} />
            <SummaryRow label="Years in practice" value={values.yearsExperience} />
          </>
        ) : (
          <SummaryRow label="Department" value={values.department === OTHER_DEPARTMENT ? values.departmentOther : values.department} />
        )}
      </dl>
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
        nextLabel={current === "review" ? "Finish setup" : "Continue"}
      >
        {body}
      </StepFrame>
      {pending && <AuthTransition title="Setting up your clinic" detail="Saving your details and opening your dashboard." />}
    </>
  );
}
