/**
 * The patient record the portal is showing. A login can be linked to several records (one per clinic or
 * doctor); the choice is kept in this cookie. The server checks it against the login's own links, so a
 * wrong value just falls back to the first record.
 */
export const ACTIVE_RECORD_COOKIE = "portal_record";

/** Remembers which linked record to show. Runs in the browser. */
export function rememberActiveRecord(patientId: string) {
  document.cookie = `${ACTIVE_RECORD_COOKIE}=${encodeURIComponent(patientId)}; path=/; max-age=31536000; samesite=lax`;
}
