-- The clinic's permissions for the doctor and receptionist roles. Null keeps the built-in preset.
ALTER TABLE "workspaces" ADD COLUMN "basicRolePermissions" JSONB;
