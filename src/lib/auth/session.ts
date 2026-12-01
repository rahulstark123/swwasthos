import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** The fields of the signed-in user that the app reads. */
export type SessionUser = { id: string; email: string | undefined; user_metadata: Record<string, unknown> };

/**
 * The signed-in user, or null.
 *
 * Uses getClaims: with Supabase's asymmetric signing keys, the session token's signature and expiry are
 * checked locally (the public signing keys are fetched once and cached), so there is no network call to
 * Supabase Auth on each request. Projects still on the older shared-secret keys fall back to asking
 * Supabase, so this is never less safe than before. A session signed out elsewhere stays valid until its
 * token expires (one hour by default); money and account changes use currentUserStrict instead.
 *
 * Cached for the rest of the request, so a layout and its page share one check.
 *
 * connection() must come first. The sign-in library reads the current time to check the token's expiry.
 * Without this call, Next.js tries to prerender those pages with a fixed time and stops the build.
 */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : undefined,
    user_metadata: (claims.user_metadata ?? {}) as Record<string, unknown>,
  };
});

/**
 * The signed-in user, checked with Supabase Auth itself on every call. Slower, but a session that was
 * signed out or blocked elsewhere is refused at once. Used for payments.
 */
export async function currentUserStrict(): Promise<SessionUser | null> {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  return { id: user.id, email: user.email, user_metadata: (user.user_metadata ?? {}) as Record<string, unknown> };
}
