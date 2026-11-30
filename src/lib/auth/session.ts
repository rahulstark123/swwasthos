import "server-only";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * The signed-in Supabase user, or null. Uses getUser, which checks the session with Supabase.
 *
 * connection() must come first. The sign-in library reads the current time to check the token's expiry.
 * Without this call, Next.js tries to prerender those pages with a fixed time and stops the build.
 * It marks the page as one that is rendered for each request.
 */
export async function currentUser() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}
