// Prints a salted scrypt hash for an admin secret (password or passcode).
// Usage: node scripts/admin-hash.mjs "your value"
// Paste the output after ADMIN_PASSWORD_HASH= or ADMIN_PASSCODE_HASH= in .env.local.
// Mirrors makeHash() in src/lib/admin/auth.ts; keep the two in step.
import { randomBytes, scryptSync } from "node:crypto";

const value = process.argv[2];
if (!value) {
  console.error('Usage: node scripts/admin-hash.mjs "value"');
  process.exit(1);
}

const salt = randomBytes(16);
const hash = scryptSync(value, salt, 64);
console.log(`scrypt.${salt.toString("hex")}.${hash.toString("hex")}`);
