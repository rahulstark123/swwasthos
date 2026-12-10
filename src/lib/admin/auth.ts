import "server-only";
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";

/**
 * Platform admin sign-in, separate from clinic accounts. Three things must all match: the admin email,
 * the password and the passcode. The values live in .env.local as hashes (never plain text in code):
 *
 *   ADMIN_EMAIL=...
 *   ADMIN_PASSWORD_HASH=scrypt.<salt>.<hash>
 *   ADMIN_PASSCODE_HASH=scrypt.<salt>.<hash>
 *   ADMIN_SESSION_SECRET=<long random string>
 *
 * Generate a hash with: node scripts/admin-hash.mjs "<value>"
 */

export const ADMIN_COOKIE = "swwasth_admin";
const SESSION_HOURS = 8;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;

// In-memory failure counter per client address. Enough to slow down guessing on one server process.
const failures = new Map<string, { count: number; since: number }>();

function hashFor(value: string, salt: Buffer): Buffer {
  return scryptSync(value, salt, 64);
}

/** Checks a value against a stored "scrypt.salt.hash" string in constant time. */
function matchesHash(value: string, stored: string | undefined): boolean {
  if (!stored) return false;
  const [scheme, saltHex, hashHex] = stored.split(".");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = hashFor(value, Buffer.from(saltHex, "hex"));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** Builds a stored hash for a value. Used by scripts/admin-hash.mjs, which mirrors this logic. */
export function makeHash(value: string): string {
  const salt = randomBytes(16);
  return `scrypt.${salt.toString("hex")}.${hashFor(value, salt).toString("hex")}`;
}

function sameText(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function adminConfigured(): boolean {
  return Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD_HASH && process.env.ADMIN_PASSCODE_HASH && process.env.ADMIN_SESSION_SECRET);
}

/** Returns true only when the email, password and passcode all match. Nothing is revealed about which one failed. */
export function checkAdminCredentials(email: string, password: string, passcode: string): boolean {
  if (!adminConfigured()) return false;
  const emailOk = sameText(email.trim().toLowerCase(), process.env.ADMIN_EMAIL!.trim().toLowerCase());
  // Check all three even when one is already wrong, so the timing does not show which one failed.
  const passwordOk = matchesHash(password, process.env.ADMIN_PASSWORD_HASH);
  const passcodeOk = matchesHash(passcode.trim(), process.env.ADMIN_PASSCODE_HASH);
  return emailOk && passwordOk && passcodeOk;
}

async function clientKey(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "unknown").split(",")[0].trim();
}

/** False when this client has used up its failed sign-in attempts for the current window. */
export async function loginAllowed(): Promise<boolean> {
  const key = await clientKey();
  const entry = failures.get(key);
  if (!entry) return true;
  if (Date.now() - entry.since > LOGIN_WINDOW_MS) {
    failures.delete(key);
    return true;
  }
  return entry.count < LOGIN_MAX_FAILURES;
}

export async function recordFailure(): Promise<void> {
  const key = await clientKey();
  const entry = failures.get(key);
  if (!entry || Date.now() - entry.since > LOGIN_WINDOW_MS) {
    failures.set(key, { count: 1, since: Date.now() });
  } else {
    entry.count += 1;
  }
}

export async function clearFailures(): Promise<void> {
  failures.delete(await clientKey());
}

function sign(expiresAt: number): string {
  return createHmac("sha256", process.env.ADMIN_SESSION_SECRET!).update(`admin:${expiresAt}`).digest("hex");
}

export async function startAdminSession(): Promise<void> {
  const expiresAt = Date.now() + SESSION_HOURS * 60 * 60 * 1000;
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, `${expiresAt}.${sign(expiresAt)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expiresAt),
  });
}

export async function endAdminSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
}

/** True when the request carries a valid, unexpired admin session cookie. */
export async function hasAdminSession(): Promise<boolean> {
  await connection(); // the expiry check reads the clock, so it must run at request time
  if (!adminConfigured()) return false;
  const raw = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!raw) return false;
  const [expText, signature] = raw.split(".");
  const expiresAt = Number(expText);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now() || !signature) return false;
  const expected = Buffer.from(sign(expiresAt), "hex");
  const actual = Buffer.from(signature, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Call at the top of every admin page and server action. Sends the visitor to the admin sign-in if needed. */
export async function requireAdmin(): Promise<void> {
  if (!(await hasAdminSession())) redirect("/adminpanel");
}
