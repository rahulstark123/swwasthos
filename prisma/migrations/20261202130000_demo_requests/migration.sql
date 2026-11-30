-- Demo requests from the landing page. Contact details: no public read access.
CREATE TYPE "DemoRequestSource" AS ENUM ('HERO', 'DEMO_MODAL');

CREATE TABLE "demo_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "source" "DemoRequestSource" NOT NULL,
    "name" TEXT NOT NULL,
    "organisation" TEXT,
    "workEmail" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "contactedAt" TIMESTAMPTZ(6),

    CONSTRAINT "demo_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "demo_requests_createdAt_idx" ON "demo_requests"("createdAt");

-- Row-level security on for every new public table (see the init migration).
ALTER TABLE "demo_requests" ENABLE ROW LEVEL SECURITY;
