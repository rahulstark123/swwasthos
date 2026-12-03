-- Staff alert choices move from memberships."alertPrefs" (JSON) into their own table. The daily summary is removed.
CREATE TABLE "notification_settings" (
    "workspaceId" INTEGER NOT NULL,
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "membershipId" UUID NOT NULL,
    "newBooking" BOOLEAN NOT NULL DEFAULT true,
    "approval" BOOLEAN NOT NULL DEFAULT true,
    "cancellation" BOOLEAN NOT NULL DEFAULT true,
    "weekly" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "notification_settings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notification_settings_membershipId_key" ON "notification_settings"("membershipId");
CREATE INDEX "notification_settings_workspaceId_idx" ON "notification_settings"("workspaceId");

ALTER TABLE "notification_settings" ADD CONSTRAINT "notification_settings_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notification_settings" ADD CONSTRAINT "notification_settings_membershipId_fkey"
  FOREIGN KEY ("membershipId") REFERENCES "memberships"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Keep each person's saved choices. The daily summary switch and its time are not copied.
INSERT INTO "notification_settings" ("workspaceId", "membershipId", "newBooking", "approval", "cancellation", "weekly", "updatedAt")
SELECT m."workspaceId", m.id,
  COALESCE((m."alertPrefs"->>'newBooking')::boolean, true),
  COALESCE((m."alertPrefs"->>'approval')::boolean, true),
  COALESCE((m."alertPrefs"->>'cancellation')::boolean, true),
  COALESCE((m."alertPrefs"->>'weekly')::boolean, false),
  now()
FROM "memberships" m
WHERE m."alertPrefs" IS NOT NULL;

ALTER TABLE "memberships" DROP COLUMN "alertPrefs";

-- Row-level security on for every new public table (see the init migration).
ALTER TABLE "notification_settings" ENABLE ROW LEVEL SECURITY;
