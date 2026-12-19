import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { decryptDocument, encryptDocument } from "@/lib/storage";

/**
 * Connecting a staff member's own video account: Google (for Google Meet links) or Zoho (for Zoho
 * Meeting). Standard OAuth 2.0 authorisation-code flow:
 *   1. /api/integrations/[provider]/start sends the person to Google or Zoho with a one-time state value.
 *   2. They agree there; the provider sends them back to /api/integrations/[provider]/callback.
 *   3. The callback checks the state, swaps the code for tokens, encrypts them and stores them.
 *
 * Each provider needs an OAuth app (client ID and secret) registered by the Rasim Labs team. Until those
 * are set on the server, the provider shows as "not set up" and cannot be connected.
 */

export type ProviderKey = "GOOGLE" | "ZOHO";

type ProviderConfig = {
  clientId: string | undefined;
  clientSecret: string | undefined;
  authUrl: string;
  tokenUrl: string;
  scope: string;
  extraAuthParams: Record<string, string>;
  revokeUrl?: (token: string) => string;
};

function config(provider: ProviderKey): ProviderConfig {
  if (provider === "GOOGLE") {
    return {
      clientId: process.env.GOOGLE_OAUTH_CLIENT_ID,
      clientSecret: process.env.GOOGLE_OAUTH_CLIENT_SECRET,
      authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
      tokenUrl: "https://oauth2.googleapis.com/token",
      // Calendar events with conference data is how Google Meet links are created for appointments.
      scope: "openid email https://www.googleapis.com/auth/calendar.events",
      extraAuthParams: { access_type: "offline", prompt: "consent", include_granted_scopes: "true" },
      revokeUrl: (token) => `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`,
    };
  }
  // Zoho runs separate data centres; India accounts use accounts.zoho.in.
  const accounts = (process.env.ZOHO_ACCOUNTS_URL || "https://accounts.zoho.in").replace(/\/$/, "");
  return {
    clientId: process.env.ZOHO_CLIENT_ID,
    clientSecret: process.env.ZOHO_CLIENT_SECRET,
    authUrl: `${accounts}/oauth/v2/auth`,
    tokenUrl: `${accounts}/oauth/v2/token`,
    scope: "ZohoMeeting.meeting.CREATE,ZohoMeeting.meeting.READ,AaaServer.profile.READ",
    extraAuthParams: { access_type: "offline", prompt: "consent" },
    revokeUrl: (token) => `${accounts}/oauth/v2/token/revoke?token=${encodeURIComponent(token)}`,
  };
}

export function integrationConfigured(provider: ProviderKey): boolean {
  const c = config(provider);
  return Boolean(c.clientId && c.clientSecret);
}

export function parseProvider(value: string): ProviderKey | null {
  const v = value.toUpperCase();
  return v === "GOOGLE" || v === "ZOHO" ? v : null;
}

export const STATE_COOKIE = "swx_oauth_state";

/** Where to send the person to agree, and the one-time state value to remember in a cookie. */
export function authorizationUrl(provider: ProviderKey, redirectUri: string): { url: string; state: string } {
  const c = config(provider);
  const state = randomBytes(24).toString("base64url");
  const params = new URLSearchParams({
    client_id: c.clientId ?? "",
    redirect_uri: redirectUri,
    response_type: "code",
    scope: c.scope,
    state,
    ...c.extraAuthParams,
  });
  return { url: `${c.authUrl}?${params.toString()}`, state };
}

type TokenSet = { access_token: string; refresh_token?: string; expires_in?: number; scope?: string; id_token?: string };

/** Email of the connected account, from Google's ID token or Zoho's profile endpoint. Best effort. */
async function accountEmail(provider: ProviderKey, tokens: TokenSet): Promise<string | null> {
  try {
    if (provider === "GOOGLE" && tokens.id_token) {
      const payload = JSON.parse(Buffer.from(tokens.id_token.split(".")[1], "base64url").toString("utf8")) as { email?: string };
      return payload.email ?? null;
    }
    if (provider === "ZOHO") {
      const accounts = config("ZOHO").authUrl.replace("/oauth/v2/auth", "");
      const res = await fetch(`${accounts}/oauth/user/info`, { headers: { Authorization: `Zoho-oauthtoken ${tokens.access_token}` }, cache: "no-store" });
      const body = (await res.json().catch(() => null)) as { Email?: string } | null;
      return body?.Email ?? null;
    }
  } catch {
    // The connection still works without the email.
  }
  return null;
}

/** Swaps the code for tokens and stores them, encrypted, for this staff member. */
export async function completeConnection(input: {
  provider: ProviderKey;
  code: string;
  redirectUri: string;
  workspaceId: number;
  profileId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const c = config(input.provider);
  if (!c.clientId || !c.clientSecret) return { ok: false, error: "This connection is not set up on the server yet." };

  const res = await fetch(c.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: input.code,
      client_id: c.clientId,
      client_secret: c.clientSecret,
      redirect_uri: input.redirectUri,
      grant_type: "authorization_code",
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const tokens = (await res.json().catch(() => null)) as (TokenSet & { error?: string }) | null;
  if (!res.ok || !tokens?.access_token || tokens.error) return { ok: false, error: "The account could not be connected. Try again." };

  const email = await accountEmail(input.provider, tokens);
  const sealed = new Uint8Array(encryptDocument(Buffer.from(JSON.stringify(tokens), "utf8")));
  const expiresAt = tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000) : null;
  await db.integrationConnection.upsert({
    where: { workspaceId_profileId_provider: { workspaceId: input.workspaceId, profileId: input.profileId, provider: input.provider } },
    create: {
      workspaceId: input.workspaceId,
      profileId: input.profileId,
      provider: input.provider,
      accountEmail: email,
      scopes: tokens.scope ?? c.scope,
      tokens: sealed,
      expiresAt,
    },
    update: { accountEmail: email, scopes: tokens.scope ?? c.scope, tokens: sealed, expiresAt, connectedAt: new Date() },
  });
  return { ok: true };
}

/** Disconnects: asks the provider to revoke the token (best effort), then deletes it here. */
export async function disconnect(workspaceId: number, profileId: string, provider: ProviderKey): Promise<boolean> {
  const row = await db.integrationConnection.findUnique({
    where: { workspaceId_profileId_provider: { workspaceId, profileId, provider } },
    select: { id: true, tokens: true },
  });
  if (!row) return false;
  try {
    const tokens = JSON.parse(decryptDocument(row.tokens).toString("utf8")) as TokenSet;
    const revoke = config(provider).revokeUrl;
    const token = tokens.refresh_token ?? tokens.access_token;
    if (revoke && token) await fetch(revoke(token), { method: "POST", cache: "no-store", signal: AbortSignal.timeout(8000) });
  } catch {
    // Revoking is a courtesy; the token is deleted here either way.
  }
  await db.integrationConnection.delete({ where: { id: row.id } });
  return true;
}

/** What the Integrations screen shows for one person: set up on the server, and their connection. */
export async function integrationsFor(workspaceId: number, profileId: string) {
  const rows = await db.integrationConnection.findMany({
    where: { workspaceId, profileId },
    select: { provider: true, accountEmail: true, connectedAt: true },
  });
  const status = (provider: ProviderKey) => {
    const row = rows.find((r) => r.provider === provider);
    return {
      configured: integrationConfigured(provider),
      connected: Boolean(row),
      accountEmail: row?.accountEmail ?? null,
      connectedAt: row ? row.connectedAt.toISOString() : null,
    };
  };
  return { google: status("GOOGLE"), zoho: status("ZOHO") };
}
