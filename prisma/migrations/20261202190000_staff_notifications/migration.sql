-- Staff alert settings (per person) and the in-app notification inbox. Written by the server only.
ALTER TABLE "memberships" ADD COLUMN "alertPrefs" JSONB;

CREATE TABLE "staff_notifications" (
    "workspaceId" INTEGER NOT NULL,
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "membershipId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "href" TEXT,
    "readAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_notifications_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "staff_notifications_membershipId_createdAt_idx" ON "staff_notifications"("membershipId", "createdAt");
CREATE INDEX "staff_notifications_workspaceId_idx" ON "staff_notifications"("workspaceId");

ALTER TABLE "staff_notifications" ADD CONSTRAINT "staff_notifications_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "staff_notifications" ADD CONSTRAINT "staff_notifications_membershipId_fkey"
  FOREIGN KEY ("membershipId") REFERENCES "memberships"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Row-level security on for every new public table (see the init migration).
ALTER TABLE "staff_notifications" ENABLE ROW LEVEL SECURITY;
