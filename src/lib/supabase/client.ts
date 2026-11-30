import { createBrowserClient } from "@supabase/ssr";

/**
 * Supabase client for Client Components (sign-in forms, realtime, Storage uploads).
 * Uses only the public URL and anon (publishable) key; data access is protected by Row Level Security.
 */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error("Supabase URL or anon key is missing. See .env.example.");
  return createBrowserClient(url, anonKey);
}
