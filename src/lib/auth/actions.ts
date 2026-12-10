"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentUserStrict } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { ensureProfile, ensureWorkspace } from "@/lib/auth/workspace";
import { validateSignIn, validateSignUp, type FieldErrors } from "@/lib/auth/validation";
import { phoneError, toE164 } from "@/lib/phone";

export type AuthState = { error?: string; message?: string; fieldErrors?: FieldErrors } | null;

function text(formData: FormData, key: string) {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

/** The password is never trimmed: a leading or trailing space is part of the password. */
function rawPassword(formData: FormData) {
  const v = formData.get("password");
  return typeof v === "string" ? v : "";
}

/** Only allow in-app paths, so a crafted link cannot send people to another site. */
function safePath(path: string, fallback: string) {
  return path.startsWith("/") && !path.startsWith("//") ? path : fallback;
}

async function siteOrigin() {
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Turns Supabase's messages into something a person can act on. Never echoes raw server text. */
function friendly(message: string, method: "email" | "phone" = "email") {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return method === "phone" ? "Phone number or password is incorrect." : "Email or password is incorrect.";
  if (m.includes("email not confirmed")) return "Confirm your email first. We sent you a link when you signed up.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Wait a few minutes and try again.";
  if (m.includes("password")) return "Choose a different, stronger password.";
  return "Something went wrong. Please try again.";
}

/**
 * Creates a clinic or patient account. Clinic accounts go to clinic setup and patient accounts go to
 * patient setup. Either way the setup starts straight away, or after the email is confirmed.
 */
export async function signUpAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const audience = text(formData, "audience") === "patient" ? "patient" : "clinic";
  // Email or phone, for patients and clinic staff alike.
  const method = text(formData, "method") === "phone" ? "phone" : "email";
  const phoneCountry = text(formData, "phoneCountry");
  const phoneNational = text(formData, "phone");
  const phoneProblem = method === "phone" ? phoneError(phoneCountry, phoneNational) : undefined;
  const values = {
    audience: audience as "patient" | "clinic",
    firstName: text(formData, "firstName"),
    lastName: text(formData, "lastName"),
    email: text(formData, "email"),
    organisation: text(formData, "organisation"),
    role: text(formData, "role"),
    password: rawPassword(formData),
    terms: formData.get("terms") === "on",
  };

  const fieldErrors = validateSignUp({ ...values, method, phoneProblem });
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  const isPatient = audience === "patient";
  const setupPath = isPatient ? "/onboarding/patient" : "/onboarding";
  const fullName = `${values.firstName} ${values.lastName}`;
  const meta = {
    audience,
    first_name: values.firstName,
    last_name: values.lastName,
    organisation: values.organisation,
    role_label: values.role,
  };
  const origin = await siteOrigin();
  const supabase = await createClient();

  if (method === "phone") {
    const phone = toE164(phoneCountry, phoneNational);
    if (!phone) return { fieldErrors: { phone: "Enter a valid phone number." } };
    const { data, error } = await supabase.auth.signUp({ phone, password: values.password, options: { data: meta } });
    if (error) {
      if (error.message.toLowerCase().includes("password")) return { fieldErrors: { password: friendly(error.message) } };
      return { error: friendly(error.message, "phone") };
    }
    if (!data.user) return { error: "Something went wrong. Please try again." };
    if (!data.session) return { error: "We could not finish signing you up with this number. Try again, or sign up with email." };
    if (isPatient) {
      await ensureProfile(data.user.id, null, fullName, phone);
    } else {
      await ensureWorkspace({
        userId: data.user.id,
        email: null,
        phone,
        firstName: values.firstName,
        lastName: values.lastName,
        organisation: values.organisation,
        roleLabel: values.role,
      });
    }
    redirect(setupPath);
  }

  const email = values.email.toLowerCase();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: values.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=${setupPath}`,
      // Kept on the user so the profile (and clinic, for clinic accounts) can be created on confirmation.
      data: meta,
    },
  });

  if (error) {
    // Supabase's own password policy can be stricter than ours. Show that message on the password field.
    if (error.message.toLowerCase().includes("password")) return { fieldErrors: { password: friendly(error.message) } };
    return { error: friendly(error.message) };
  }
  // An existing, confirmed email returns a user with no identities instead of an error.
  if (!data.user || data.user.identities?.length === 0) {
    return { fieldErrors: { email: "An account with this email already exists. Sign in instead." } };
  }

  if (data.session) {
    if (isPatient) {
      await ensureProfile(data.user.id, email, fullName);
    } else {
      await ensureWorkspace({
        userId: data.user.id,
        email,
        firstName: values.firstName,
        lastName: values.lastName,
        organisation: values.organisation,
        roleLabel: values.role,
      });
    }
    redirect(setupPath);
  }

  return { message: `We sent a confirmation link to ${email}. Open it to finish setting up your account.` };
}

/** Signs in a clinic team member or a patient (by email or phone), and sends them to the right place. */
export async function signInAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const audience = text(formData, "audience") === "patient" ? "patient" : "clinic";
  const method = text(formData, "method") === "phone" ? "phone" : "email";
  const email = text(formData, "email").toLowerCase();
  const password = rawPassword(formData);
  const phoneCountry = text(formData, "phoneCountry");
  const phoneNational = text(formData, "phone");
  const phoneProblem = method === "phone" ? phoneError(phoneCountry, phoneNational) : undefined;

  const fieldErrors = validateSignIn({ email, password, method, phoneProblem });
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  const supabase = await createClient();
  const phone = method === "phone" ? toE164(phoneCountry, phoneNational) : null;
  const { data, error } =
    method === "phone" && phone
      ? await supabase.auth.signInWithPassword({ phone, password })
      : await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return { error: friendly(error?.message ?? "", method) };

  const user = data.user;
  const meta = user.user_metadata ?? {};
  const firstName = String(meta.first_name ?? "");
  const lastName = String(meta.last_name ?? "");

  if (audience === "patient") {
    // Supabase keeps the phone without a leading plus; the profile stores it in international form.
    const userPhone = user.phone ? `+${user.phone.replace(/^\+/, "")}` : null;
    await ensureProfile(user.id, user.email ?? (method === "email" ? email : null), `${firstName} ${lastName}`, userPhone);
    const intake = await db.patientIntake.findUnique({ where: { profileId: user.id }, select: { completedAt: true } });
    redirect(intake?.completedAt ? "/portal" : "/onboarding/patient");
  }

  let membership = await db.membership.findFirst({ where: { profileId: user.id }, select: { onboardedAt: true } });
  if (!membership) {
    if (typeof meta.organisation !== "string" || !meta.organisation) {
      await supabase.auth.signOut();
      return { error: "No clinic is linked to this account. Create a clinic account or ask your clinic for an invite." };
    }
    await ensureWorkspace({
      userId: user.id,
      email: user.email ?? (method === "email" ? email : null),
      phone: user.phone ? `+${user.phone.replace(/^\+/, "")}` : null,
      firstName,
      lastName,
      organisation: meta.organisation,
      roleLabel: String(meta.role_label ?? ""),
    });
    membership = { onboardedAt: null };
  }

  redirect(membership.onboardedAt ? "/dashboard" : "/onboarding");
}

/** Ends the Supabase session on this device, then goes to `to`. */
export async function signOutAction(to: string) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(safePath(to, "/login"));
}

/**
 * Finishes a clinic account created with Google, which has no clinic details yet. Creates the clinic
 * the same way email sign-up does, then sends the person to clinic setup.
 */
export async function completeGoogleClinicAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const organisation = text(formData, "organisation");
  const role = text(formData, "role");
  const fieldErrors: FieldErrors = {};
  if (organisation.length < 2) fieldErrors.organisation = "Enter your clinic's name.";
  if (!role) fieldErrors.role = "Choose your role.";
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  const user = await currentUserStrict();
  if (!user) redirect("/login?error=confirm");

  const meta = user.user_metadata;
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const parts = (str(meta.full_name) || str(meta.name)).split(/\s+/);
  const firstName = str(meta.given_name) || parts[0] || "";
  const lastName = str(meta.family_name) || parts.slice(1).join(" ");

  await ensureWorkspace({ userId: user.id, email: user.email ?? "", firstName, lastName, organisation, roleLabel: role });
  redirect("/onboarding");
}
