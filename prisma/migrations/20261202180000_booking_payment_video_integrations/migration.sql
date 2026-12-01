-- Booking types: how patients pay, and which video service a video visit uses.
CREATE TYPE "BookingPaymentMode" AS ENUM ('AT_CLINIC', 'ONLINE');
CREATE TYPE "VideoProvider" AS ENUM ('BUILT_IN', 'GOOGLE_MEET', 'ZOHO_MEETING');

ALTER TABLE "booking_types"
  ADD COLUMN "paymentMode" "BookingPaymentMode" NOT NULL DEFAULT 'AT_CLINIC',
  ADD COLUMN "videoProvider" "VideoProvider";

-- Staff members' connected accounts. Tokens are encrypted by the server before they are stored.
CREATE TYPE "IntegrationProvider" AS ENUM ('GOOGLE', 'ZOHO');

CREATE TABLE "integration_connections" (
    "workspaceId" INTEGER NOT NULL,
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "profileId" UUID NOT NULL,
    "provider" "IntegrationProvider" NOT NULL,
    "accountEmail" TEXT,
    "scopes" TEXT,
    "tokens" BYTEA NOT NULL,
    "expiresAt" TIMESTAMPTZ(6),
    "connectedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "integration_connections_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "integration_connections_workspaceId_profileId_provider_key" ON "integration_connections"("workspaceId", "profileId", "provider");
CREATE INDEX "integration_connections_workspaceId_idx" ON "integration_connections"("workspaceId");
ALTER TABLE "integration_connections" ADD CONSTRAINT "integration_connections_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Row-level security on for every new public table (see the init migration).
ALTER TABLE "integration_connections" ENABLE ROW LEVEL SECURITY;
