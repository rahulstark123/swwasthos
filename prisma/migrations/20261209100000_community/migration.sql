-- Clinic community: a group for patients who have booked. Doctors post to it; patients read posts and cannot write back.

-- CreateTable
CREATE TABLE "community_members" (
    "workspaceId" INTEGER NOT NULL,
    "id" UUID NOT NULL,
    "patientId" UUID NOT NULL,
    "addedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "community_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "community_posts" (
    "workspaceId" INTEGER NOT NULL,
    "id" UUID NOT NULL,
    "authorId" UUID,
    "authorName" TEXT NOT NULL,
    "title" VARCHAR(120),
    "body" VARCHAR(1000) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "community_posts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "community_members_workspaceId_patientId_key" ON "community_members"("workspaceId", "patientId");

-- CreateIndex
CREATE INDEX "community_posts_workspaceId_createdAt_idx" ON "community_posts"("workspaceId", "createdAt");

-- AddForeignKey
ALTER TABLE "community_members" ADD CONSTRAINT "community_members_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_members" ADD CONSTRAINT "community_members_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_posts" ADD CONSTRAINT "community_posts_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_posts" ADD CONSTRAINT "community_posts_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Row Level Security, as on the other clinic tables. The app reads and writes through the server.
ALTER TABLE "community_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "community_posts" ENABLE ROW LEVEL SECURITY;

-- The new "community" permission. Owners and administrators hold every permission. Doctors without a custom role
-- get it, so they can post to the community straight away.
UPDATE "memberships" SET "permissions" = array_append("permissions", 'community')
    WHERE "role" IN ('OWNER', 'ADMIN') AND NOT ('community' = ANY("permissions"));
UPDATE "memberships" SET "permissions" = array_append("permissions", 'community')
    WHERE "role" = 'DOCTOR' AND "customRoleId" IS NULL AND NOT ('community' = ANY("permissions"));
