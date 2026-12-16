"use client";

import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from "react";
import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { ENQUIRY_EMAIL, SUPPORT_EMAIL } from "@/components/site/site-links";
import { emailError } from "@/lib/auth/validation";
import { cn } from "@/lib/cn";
import { COUNTRY_OPTIONS, DEFAULT_COUNTRY, phoneError } from "@/lib/phone";
import { sendDemoRequest } from "./demo-request";

type Field = "name" | "organisation" | "email" | "phone";
type Errors = Partial<Record<Field, string>>;

const focusRing = "outline-none focus-visible:ring-[3px] focus-visible:ring-cobalt-700/60";

/** One line of the letter: the words are the field's label, and the blank is the field. */
const lineClass = "flex flex-col gap-x-4 gap-y-1 sm:flex-row sm:items-baseline";
const wordsClass = "shrink-0 font-display text-2xl font-light leading-snug sm:text-[2rem]";
const blankClass =
  "min-w-0 rounded-none border-0 border-b-2 border-cobalt-950/35 bg-transparent px-0 py-2 font-display text-2xl leading-snug text-cobalt-700 outline-none transition-colors placeholder:font-light placeholder:text-cobalt-950/50 hover:border-cobalt-950/60 focus:border-cobalt-700 focus:shadow-[0_2px_0_0_#1f3fbf] aria-invalid:border-red-800 autofill:shadow-[inset_0_0_0_100px_#ebdabf] sm:text-[2rem]";

const STEPS = [
  "We read your details and what your clinic needs.",
  "Our team contacts you on the phone or email you shared.",
  "We walk you through the app with your own questions.",
];

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-2 flex items-center gap-2 text-sm font-medium text-red-800">
      <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}

/** Links an input to its error message. */
function fieldProps(field: Field, errors: Errors): InputHTMLAttributes<HTMLInputElement> {
  return {
    id: `contact-${field}`,
    name: field,
    "aria-invalid": Boolean(errors[field]),
    "aria-describedby": errors[field] ? `contact-${field}-error` : undefined,
  };
}

/**
 * The demo request, written as a short letter with blanks to fill in.
 * Sand in both light and dark mode, so it stands apart from the cobalt band above it.
 */
export function ContactSection() {
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  /** The address the request was sent from. Set only once the server has saved it. */
  const [sentTo, setSentTo] = useState("");
  const successRef = useRef<HTMLDivElement>(null);

  // Move keyboard and screen reader focus to the confirmation, so the person knows the request went through.
  useEffect(() => {
    if (sentTo) successRef.current?.focus();
  }, [sentTo]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    const country = value("country") || DEFAULT_COUNTRY;

    const found: Errors = {};
    if (!value("name")) found.name = "Enter your name.";
    const emailProblem = emailError(value("email"));
    if (emailProblem) found.email = emailProblem;
    const phoneProblem = phoneError(country, value("phone"));
    if (phoneProblem) found.phone = phoneProblem;
    setErrors(found);
    setFailure("");
    const first = Object.keys(found)[0];
    if (first) {
      form.querySelector<HTMLInputElement>(`#contact-${first}`)?.focus();
      return;
    }

    setBusy(true);
    const result = await sendDemoRequest({
      source: "hero",
      name: value("name"),
      organisation: value("organisation"),
      workEmail: value("email"),
      phoneCountry: country,
      phone: value("phone"),
    });
    setBusy(false);
    if (result.ok) setSentTo(value("email"));
    else setFailure(result.error);
  }

  /** An error goes away as soon as the person edits that field. */
  const clear = (field: Field) => () => setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));

  return (
    <section id="contact" className="bg-sand-200 py-24 text-cobalt-950 sm:py-32">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-14 px-4 sm:px-6 lg:grid-cols-12 lg:gap-16">
        <div className="flex flex-col lg:col-span-4">
          <h2 className="text-balance font-display text-5xl font-light leading-[1.05] tracking-[-0.02em] sm:text-6xl">Book a free demo</h2>
          <p className="mt-6 max-w-sm text-pretty text-lg leading-relaxed text-cobalt-950/80">
            A 15-minute walkthrough of the app, for your kind of practice. A real person will reply.
          </p>

          <div className="mt-8 flex flex-col items-start gap-4 lg:mt-auto lg:pt-12">
            {[
              { label: "Prefer to write to us?", email: ENQUIRY_EMAIL },
              { label: "Already using Health and need help?", email: SUPPORT_EMAIL },
            ].map((item) => (
              <div key={item.email}>
                <p className="text-sm text-cobalt-950/80">{item.label}</p>
                <a
                  href={`mailto:${item.email}`}
                  className={cn("flex min-h-11 items-center rounded-md text-lg font-medium underline-offset-4 hover:underline", focusRing)}
                >
                  {item.email}
                </a>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8">
          {sentTo ? (
            <div ref={successRef} tabIndex={-1} role="status" className="outline-none">
              <p className="font-display text-4xl font-light tracking-[-0.02em] sm:text-5xl">Request received</p>
              <p className="mt-3 text-lg text-cobalt-950/80">Thank you. Here is what happens next.</p>
              <ol className="mt-8 border-b border-cobalt-950/20">
                {STEPS.map((step, index) => (
                  <li key={step} className="flex items-baseline gap-5 border-t border-cobalt-950/20 py-5">
                    <span className="font-display text-3xl font-light text-cobalt-700">{index + 1}</span>
                    <span className="text-lg leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-6 text-cobalt-950/80">
                We will reply to <span className="break-words font-medium text-cobalt-950">{sentTo}</span>.
              </p>
              <button
                type="button"
                onClick={() => setSentTo("")}
                className={cn(
                  "mt-6 flex min-h-12 cursor-pointer items-center rounded-full border-2 border-cobalt-950/35 px-6 font-medium transition-colors hover:border-cobalt-950",
                  focusRing,
                )}
              >
                Send another request
              </button>
            </div>
          ) : (
            <form noValidate onSubmit={submit} className="flex flex-col gap-8">
              <div>
                <div className={lineClass}>
                  <label htmlFor="contact-name" className={wordsClass}>
                    Hi, my name is
                  </label>
                  <input
                    {...fieldProps("name", errors)}
                    autoComplete="name"
                    aria-required="true"
                    placeholder="your name"
                    onChange={clear("name")}
                    className={cn(blankClass, "w-full sm:flex-1")}
                  />
                </div>
                <FieldError id="contact-name-error" message={errors.name} />
              </div>

              <div>
                <div className={lineClass}>
                  <label htmlFor="contact-organisation" className={wordsClass}>
                    and I work at
                  </label>
                  <input
                    {...fieldProps("organisation", errors)}
                    autoComplete="organization"
                    maxLength={120}
                    placeholder="clinic or hospital (optional)"
                    className={cn(blankClass, "w-full sm:flex-1")}
                  />
                </div>
              </div>

              <div>
                <div className={lineClass}>
                  <label htmlFor="contact-email" className={wordsClass}>
                    Write to me at
                  </label>
                  <input
                    {...fieldProps("email", errors)}
                    type="email"
                    autoComplete="email"
                    aria-required="true"
                    placeholder="you@example.com"
                    onChange={clear("email")}
                    className={cn(blankClass, "w-full sm:flex-1")}
                  />
                </div>
                <FieldError id="contact-email-error" message={errors.email} />
              </div>

              <div>
                <div className={lineClass}>
                  <label htmlFor="contact-phone" className={wordsClass}>
                    or call me on
                  </label>
                  <div className="flex w-full min-w-0 flex-1 items-baseline gap-3">
                    <select name="country" aria-label="Country code" defaultValue={DEFAULT_COUNTRY} className={cn(blankClass, "w-36 shrink-0 sm:w-52")}>
                      {COUNTRY_OPTIONS.map((country) => (
                        <option key={country.code} value={country.code} className="bg-white font-body text-base text-cobalt-950">
                          {country.dial} {country.name}
                        </option>
                      ))}
                    </select>
                    <input
                      {...fieldProps("phone", errors)}
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      aria-required="true"
                      placeholder="98765 43210"
                      onChange={clear("phone")}
                      className={cn(blankClass, "flex-1")}
                    />
                  </div>
                </div>
                <FieldError id="contact-phone-error" message={errors.phone} />
              </div>

              <div className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-center">
                <button
                  type="submit"
                  disabled={busy}
                  className={cn(
                    "group flex min-h-14 shrink-0 cursor-pointer items-center justify-center gap-3 rounded-full bg-cobalt-700 px-8 text-lg font-medium text-white transition-colors hover:bg-cobalt-900 disabled:cursor-wait disabled:opacity-70 focus-visible:ring-offset-2 focus-visible:ring-offset-sand-200",
                    focusRing,
                  )}
                >
                  {busy ? "Sending…" : "Request my demo"}
                  {busy ? (
                    <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="size-5 transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
                  )}
                </button>
                {failure && (
                  <p role="alert" className="flex items-center gap-2 font-medium text-red-800">
                    <AlertCircle className="size-5 shrink-0" aria-hidden="true" />
                    {failure}
                  </p>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
