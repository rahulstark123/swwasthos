import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ensureProfile, ensureWorkspace } from "@/lib/auth/workspace";
import { createClient } from "@/lib/supabase/server";

/** Only in-app paths, so a crafted link cannot send people to another site. */
const safe = (path: string | null, fallback: string) => (path && path.startsWith("/") && !path.startsWith("//") ? path : fallback);

/** Names from an email sign-up, or from Google (given_name / family_name / full_name). */
function namesFrom(meta: Record<string, unknown>) {
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  let first = str(meta.first_name) || str(meta.given_name);
  let last = str(meta.last_name) || str(meta.family_name);
  if (!first && !last) {
    const parts = (str(meta.full_name) || str(meta.name)).split(/\s+/);
    first = parts[0] ?? "";
    last = parts.slice(1).join(" ");
  }
  return { firstName: first, lastName: last };
}

/**
 * Landing point for email confirmation links and for Google sign-in. Exchanges the one-time code for a
 * session, then creates the profile (and clinic, where the details are known) and sends the person on.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const intent = searchParams.get("intent") === "signin" ? "signin" : "signup";
  const audienceParam = searchParams.get("audience") === "patient" ? "patient" : "clinic";

  if (!code) return NextResponse.redirect(new URL("/login?error=confirm", origin));

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(new URL("/login?error=confirm", origin));

  const user = data.user;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  // Email sign-ups store the audience on the user. Google sign-ups carry it in the callback URL instead.
  const audience = meta.audience === "patient" || meta.audience === "clinic" ? meta.audience : audienceParam;
  const { firstName, lastName } = namesFrom(meta);
  const fullName = `${firstName} ${lastName}`.trim();
  const defaultNext = audience === "patient" ? "/onboarding/patient" : "/onboarding";
  const next = safe(searchParams.get("next"), defaultNext);

  if (audience === "patient") {
    await ensureProfile(user.id, user.email ?? null, fullName);
    return NextResponse.redirect(new URL(next, origin));
  }

  // Clinic account.
  if (typeof meta.organisation === "string" && meta.organisation) {
    await ensureWorkspace({
      userId: user.id,
      email: user.email ?? "",
      firstName,
      lastName,
      organisation: meta.organisation,
      roleLabel: String(meta.role_label ?? ""),
    });
    return NextResponse.redirect(new URL(next, origin));
  }

  const membership = await db.membership.findFirst({ where: { profileId: user.id }, select: { id: true } });
  if (membership) return NextResponse.redirect(new URL(next, origin));

  // A Google user with no clinic yet. Signing in does not create a clinic; signing up asks for its details.
  if (intent === "signin") {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?error=no-clinic", origin));
  }
  return NextResponse.redirect(new URL("/signup/clinic-details", origin));
}
