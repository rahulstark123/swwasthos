// Adds a few demo requests so the admin panel has something to show.
// Every row's organisation starts with "[DEMO]", so they are easy to spot and remove.
//   node scripts/seed-admin-demo.mjs            add the demo rows (skips if they already exist)
//   node scripts/seed-admin-demo.mjs --remove   delete every "[DEMO]" demo request
import { readFileSync } from "node:fs";
import pg from "pg";

// Read .env.local without extra packages. Real environment variables win over the file.
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
}

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is missing in .env.local");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
const remove = process.argv.includes("--remove");

try {
  if (remove) {
    const res = await pool.query(`DELETE FROM "demo_requests" WHERE "organisation" LIKE '[DEMO]%'`);
    console.log(`Removed ${res.rowCount} demo request(s).`);
  } else {
    const existing = await pool.query(`SELECT COUNT(*)::int AS n FROM "demo_requests" WHERE "organisation" LIKE '[DEMO]%'`);
    if (existing.rows[0].n > 0) {
      console.log(`Demo rows already present (${existing.rows[0].n}). Nothing added.`);
    } else {
      const day = 24 * 60 * 60 * 1000;
      const now = Date.now();
      const rows = [
        { name: "Dr. Meera Iyer", org: "[DEMO] Iyer Dental Care", email: "meera.demo@example.com", source: "HERO", ago: 0.2, contacted: false },
        { name: "Rohan Mehta", org: "[DEMO] Mehta Polyclinic", email: "rohan.demo@example.com", source: "DEMO_MODAL", ago: 1, contacted: false },
        { name: "Dr. Farah Khan", org: "[DEMO] Khan Skin Clinic", email: "farah.demo@example.com", source: "HERO", ago: 2, contacted: true },
        { name: "Sanjay Rao", org: "[DEMO] Rao Multi-speciality Hospital", email: "sanjay.demo@example.com", source: "DEMO_MODAL", ago: 4, contacted: false },
        { name: "Dr. Kavya Nair", org: "[DEMO] Nair Family Clinic", email: "kavya.demo@example.com", source: "HERO", ago: 9, contacted: true },
        { name: "Imran Sheikh", org: "[DEMO] Sheikh Diagnostics", email: "imran.demo@example.com", source: "HERO", ago: 16, contacted: false },
      ];
      for (const r of rows) {
        const created = new Date(now - r.ago * day);
        const contactedAt = r.contacted ? new Date(created.getTime() + 0.5 * day) : null;
        await pool.query(
          `INSERT INTO "demo_requests" ("id","source","name","organisation","workEmail","createdAt","contactedAt")
           VALUES (gen_random_uuid(), $1::"DemoRequestSource", $2, $3, $4, $5, $6)`,
          [r.source, r.name, r.org, r.email, created, contactedAt],
        );
      }
      console.log(`Added ${rows.length} demo requests. Remove them with: node scripts/seed-admin-demo.mjs --remove`);
    }
  }
} finally {
  await pool.end();
}
