import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Supabase with the service role key, for actions only the server may take, such as creating a staff
 * member's login. The key bypasses row-level security, so it is read on the server only and never sent
 * to the browser. Nothing here keeps a session.
 */
export function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Staff logins can't be created: SUPABASE_SERVICE_ROLE_KEY is not set on the server.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
