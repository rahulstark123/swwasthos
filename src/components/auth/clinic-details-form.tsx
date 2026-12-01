"use client";

import { useActionState } from "react";
import { completeGoogleClinicAction } from "@/lib/auth/actions";
import { AuthShell, FieldError, fieldLabel, inputClass, primaryButton } from "./auth-shell";
import AuthTransition from "./auth-transition";

const roles = ["Clinic owner / lead doctor", "Doctor", "Receptionist", "Clinic administrator"];

/** Asked once after a clinic signs up with Google: the clinic's name and the person's role. */
export default function ClinicDetailsForm() {
  const [state, formAction, pending] = useActionState(completeGoogleClinicAction, null);
  const orgError = state?.fieldErrors?.organisation;
  const roleError = state?.fieldErrors?.role;

  return (
    <AuthShell
      audience="clinic"
      title="Tell us about your clinic"
      subtitle="Your Google account is ready. Add the clinic details to finish creating your workspace."
      footer={<span>You can change these later in Settings.</span>}
    >
      {state?.error && (
        <p role="alert" className="mb-gutter-md rounded-sm bg-error-container px-gutter-md py-2 font-body text-body-sm text-on-error-container">
          {state.error}
        </p>
      )}
      <form action={formAction} noValidate className="flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-1.5">
          <label className={fieldLabel}>
            Clinic name
            <input
              name="organisation"
              placeholder="e.g. Sunrise Care Clinic"
              aria-invalid={orgError ? true : undefined}
              aria-describedby={orgError ? "gcd-org-error" : undefined}
              className={inputClass(!!orgError)}
            />
          </label>
          <FieldError id="gcd-org-error" message={orgError} />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className={fieldLabel}>
            Your role
            <select name="role" defaultValue="" aria-invalid={roleError ? true : undefined} className={inputClass(!!roleError)}>
              <option value="" disabled>
                Choose a role
              </option>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <FieldError id="gcd-role-error" message={roleError} />
        </div>

        <button type="submit" disabled={pending} className={primaryButton}>
          Create clinic workspace
        </button>
      </form>
      {pending && <AuthTransition title="Creating your clinic" detail="Setting up your workspace." />}
    </AuthShell>
  );
}
