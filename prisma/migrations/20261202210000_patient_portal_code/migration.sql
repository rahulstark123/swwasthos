-- Permanent 8-digit portal code for every patient. The patient enters it once to link their login.

ALTER TABLE "patients" ADD COLUMN "portalCode" CHAR(8);

-- Give every existing patient a distinct code. Each patient gets a number from a shuffled order; multiplying by
-- 7919 (prime, and not a factor of 90000000) maps the shuffled numbers to different values, so no two collide.
WITH numbered AS (
  SELECT "id", row_number() OVER (ORDER BY random()) AS k
  FROM "patients"
  WHERE "portalCode" IS NULL
)
UPDATE "patients" AS p
SET "portalCode" = (10000000 + ((numbered.k::bigint * 7919) % 90000000))::text
FROM numbered
WHERE p."id" = numbered."id";

CREATE UNIQUE INDEX "patients_portalCode_key" ON "patients"("portalCode");
