import { NextResponse, type NextRequest } from "next/server";
import { ensureProfile, ensureWorkspace } from "@/lib/auth/workspace";
import { createClient } from "@/lib/supabase/server";

/**
 * Landing point for the email confirmation link. Exchanges the one-time code for a session, creates
 * the profile (and clinic, for clinic accounts) from the sign-up details, then sends the user on.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/onboarding";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/onboarding";

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const meta = data.user.user_metadata ?? {};
      const firstName = String(meta.first_name ?? "");
      const lastName = String(meta.last_name ?? "");
      if (meta.audience === "patient") {
        await ensureProfile(data.user.id, data.user.email ?? "", `${firstName} ${lastName}`);
      } else if (typeof meta.organisation === "string" && meta.organisation) {
        await ensureWorkspace({
          userId: data.user.id,
          email: data.user.email ?? "",
          firstName,
          lastName,
          organisation: meta.organisation,
          roleLabel: String(meta.role_label ?? ""),
        });
      }
      return NextResponse.redirect(new URL(next, origin));
    }
  }

  return NextResponse.redirect(new URL("/login?error=confirm", origin));
}
