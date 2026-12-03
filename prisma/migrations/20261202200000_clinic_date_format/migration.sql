-- The date format is a clinic setting, so everyone in the clinic sees dates the same way.
ALTER TABLE "workspaces" ADD COLUMN "dateFormat" TEXT NOT NULL DEFAULT 'DD/MM/YYYY';
