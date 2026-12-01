import { randomBytes } from "node:crypto";

/**
 * The public booking page address for a clinic: its name plus a 6-character code, e.g.
 * "sanjeevani-k7p2qx". The code avoids 0, 1, i, l and o so it is easy to read aloud and type.
 */
const CODE_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz"; // 30 characters
const CODE_LENGTH = 6;

export function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "clinic"
  );
}

/** A random code from CODE_ALPHABET. Bytes that would bias the result are skipped. */
function randomCode(): string {
  const limit = Math.floor(256 / CODE_ALPHABET.length) * CODE_ALPHABET.length; // 240
  let code = "";
  while (code.length < CODE_LENGTH) {
    for (const byte of randomBytes(CODE_LENGTH * 2)) {
      if (byte < limit && code.length < CODE_LENGTH) code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
    }
  }
  return code;
}

export function newBookingSlug(clinicName: string): string {
  return `${slugify(clinicName)}-${randomCode()}`;
}
