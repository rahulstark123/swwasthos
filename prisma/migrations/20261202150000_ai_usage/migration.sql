-- AI assistant usage: one row per question asked. Counted against the clinic's monthly credits.
CREATE TYPE "AiUsageStatus" AS ENUM ('RESERVED', 'DONE', 'FAILED');

CREATE TABLE "ai_usage" (
    "workspaceId" INTEGER NOT NULL,
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "profileId" UUID NOT NULL,
    "questionId" TEXT NOT NULL,
    "credits" INTEGER NOT NULL,
    "status" "AiUsageStatus" NOT NULL DEFAULT 'RESERVED',
    "answer" TEXT,
    "tokens" INTEGER,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_usage_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "ai_usage_workspaceId_createdAt_idx" ON "ai_usage"("workspaceId", "createdAt");
CREATE INDEX "ai_usage_workspaceId_questionId_createdAt_idx" ON "ai_usage"("workspaceId", "questionId", "createdAt");

-- Row-level security on for every new public table (see the init migration).
ALTER TABLE "ai_usage" ENABLE ROW LEVEL SECURITY;
