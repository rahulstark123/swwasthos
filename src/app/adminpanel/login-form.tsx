"use client";

import { useActionState, useId, useState } from "react";
import { Icon } from "@/components/app/ui";
import { signIn, type LoginState } from "./actions";

const initial: LoginState = {};

const fieldClass =
  "h-11 w-full rounded-md border border-outline-variant bg-surface px-3 font-body text-body-md text-on-surface outline-none transition focus:border-emerald focus:ring-2 focus:ring-emerald/20";

/** A password-style input with an eye button that shows or hides the value. */
function SecretField({ name, label, autoComplete }: { name: string; label: string; autoComplete: string }) {
  const id = useId();
  const [visible, setVisible] = useState(false);

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-label text-label-md text-on-surface-variant">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          required
          autoComplete={autoComplete}
          className={`${fieldClass} pr-11`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          aria-controls={id}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-on-surface-variant transition hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/30"
        >
          <Icon name={visible ? "visibility_off" : "visibility"} className="text-title-md" />
        </button>
      </div>
    </div>
  );
}

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, initial);
  const emailId = useId();

  return (
    <form action={action} className="flex flex-col gap-gutter-md" autoComplete="off">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={emailId} className="font-label text-label-md text-on-surface-variant">
          Admin email
        </label>
        <input id={emailId} name="email" type="email" required autoComplete="off" className={fieldClass} />
      </div>

      <SecretField name="password" label="Password" autoComplete="new-password" />
      <SecretField name="passcode" label="Passcode" autoComplete="new-password" />

      {state.error ? (
        <p role="alert" className="rounded-md bg-error-container px-3 py-2 font-body text-body-sm text-on-error-container">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="h-11 rounded-md bg-primary font-label text-label-lg text-on-primary transition hover:bg-primary/90 disabled:opacity-60"
      >
        {pending ? "Checking…" : "Open admin panel"}
      </button>
    </form>
  );
}
