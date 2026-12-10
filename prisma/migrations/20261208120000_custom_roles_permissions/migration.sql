-- Roles and permissions: a permission list per person, and custom roles a clinic builds itself.
-- Existing people get the permissions their role already had, so nothing changes until an owner or
-- administrator edits them.

CREATE TABLE "custom_roles" (
    "workspaceId" INTEGER NOT NULL,
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "description" TEXT,
    "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "custom_roles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "custom_roles_workspaceId_name_key" ON "custom_roles"("workspaceId", "name");
CREATE INDEX "custom_roles_workspaceId_idx" ON "custom_roles"("workspaceId");

ALTER TABLE "custom_roles" ADD CONSTRAINT "custom_roles_workspaceId_fkey"
    FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "memberships" ADD COLUMN "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "memberships" ADD COLUMN "customRoleId" UUID;
CREATE INDEX "memberships_customRoleId_idx" ON "memberships"("customRoleId");
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_customRoleId_fkey"
    FOREIGN KEY ("customRoleId") REFERENCES "custom_roles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "invitations" ADD COLUMN "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "invitations" ADD COLUMN "customRoleId" UUID;
CREATE INDEX "invitations_customRoleId_idx" ON "invitations"("customRoleId");
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_customRoleId_fkey"
    FOREIGN KEY ("customRoleId") REFERENCES "custom_roles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: the four basic roles' permissions. Owners and administrators get everything.
UPDATE "memberships" SET "permissions" = ARRAY['queue', 'appointments', 'patients', 'billing', 'reports', 'team', 'clinic']
    WHERE "role" IN ('OWNER', 'ADMIN');
UPDATE "memberships" SET "permissions" = ARRAY['queue', 'appointments', 'patients', 'reports']
    WHERE "role" = 'DOCTOR';
UPDATE "memberships" SET "permissions" = ARRAY['queue', 'appointments', 'patients', 'billing']
    WHERE "role" = 'RECEPTIONIST';

UPDATE "invitations" SET "permissions" = ARRAY['queue', 'appointments', 'patients', 'billing', 'reports', 'team', 'clinic']
    WHERE "role" IN ('OWNER', 'ADMIN');
UPDATE "invitations" SET "permissions" = ARRAY['queue', 'appointments', 'patients', 'reports']
    WHERE "role" = 'DOCTOR';
UPDATE "invitations" SET "permissions" = ARRAY['queue', 'appointments', 'patients', 'billing']
    WHERE "role" = 'RECEPTIONIST';

-- Row-level security on for every new public table (see the init migration).
ALTER TABLE "custom_roles" ENABLE ROW LEVEL SECURITY;
