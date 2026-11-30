-- Owners can ask for their clinic to be deleted. The app records the request only; the team reviews it.
CREATE TYPE "DeletionRequestStatus" AS ENUM ('PENDING', 'CANCELLED', 'PROCESSED');

CREATE TABLE "deletion_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "workspaceId" INTEGER NOT NULL,
    "requestedById" UUID NOT NULL,
    "reason" TEXT,
    "status" "DeletionRequestStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelledAt" TIMESTAMPTZ(6),
    "processedAt" TIMESTAMPTZ(6),

    CONSTRAINT "deletion_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "deletion_requests_workspaceId_status_idx" ON "deletion_requests"("workspaceId", "status");

ALTER TABLE "deletion_requests" ADD CONSTRAINT "deletion_requests_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Row-level security on for every new public table (see the init migration).
ALTER TABLE "deletion_requests" ENABLE ROW LEVEL SECURITY;
