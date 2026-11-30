-- Workspaces: the workspace number is the key of the clinic table, and every clinic table points at it.
BEGIN;

-- Step 1: remove the organization links from every clinic table.
ALTER TABLE "outlets" DROP CONSTRAINT IF EXISTS "outlets_workspaceId_fkey";
ALTER TABLE "outlets" DROP CONSTRAINT IF EXISTS "outlets_organizationId_fkey";
ALTER TABLE "outlets" DROP COLUMN "organizationId";
ALTER TABLE "memberships" DROP CONSTRAINT IF EXISTS "memberships_workspaceId_fkey";
ALTER TABLE "memberships" DROP CONSTRAINT IF EXISTS "memberships_organizationId_fkey";
ALTER TABLE "memberships" DROP COLUMN "organizationId";
ALTER TABLE "membership_outlets" DROP CONSTRAINT IF EXISTS "membership_outlets_workspaceId_fkey";
ALTER TABLE "membership_outlets" DROP CONSTRAINT IF EXISTS "membership_outlets_organizationId_fkey";
ALTER TABLE "doctor_profiles" DROP CONSTRAINT IF EXISTS "doctor_profiles_workspaceId_fkey";
ALTER TABLE "doctor_profiles" DROP CONSTRAINT IF EXISTS "doctor_profiles_organizationId_fkey";
ALTER TABLE "invitations" DROP CONSTRAINT IF EXISTS "invitations_workspaceId_fkey";
ALTER TABLE "invitations" DROP CONSTRAINT IF EXISTS "invitations_organizationId_fkey";
ALTER TABLE "invitations" DROP COLUMN "organizationId";
ALTER TABLE "patients" DROP CONSTRAINT IF EXISTS "patients_workspaceId_fkey";
ALTER TABLE "patients" DROP CONSTRAINT IF EXISTS "patients_organizationId_fkey";
ALTER TABLE "patients" DROP COLUMN "organizationId";
ALTER TABLE "patient_accounts" DROP CONSTRAINT IF EXISTS "patient_accounts_workspaceId_fkey";
ALTER TABLE "patient_accounts" DROP CONSTRAINT IF EXISTS "patient_accounts_organizationId_fkey";
ALTER TABLE "allergies" DROP CONSTRAINT IF EXISTS "allergies_workspaceId_fkey";
ALTER TABLE "allergies" DROP CONSTRAINT IF EXISTS "allergies_organizationId_fkey";
ALTER TABLE "problems" DROP CONSTRAINT IF EXISTS "problems_workspaceId_fkey";
ALTER TABLE "problems" DROP CONSTRAINT IF EXISTS "problems_organizationId_fkey";
ALTER TABLE "medications" DROP CONSTRAINT IF EXISTS "medications_workspaceId_fkey";
ALTER TABLE "medications" DROP CONSTRAINT IF EXISTS "medications_organizationId_fkey";
ALTER TABLE "vitals_readings" DROP CONSTRAINT IF EXISTS "vitals_readings_workspaceId_fkey";
ALTER TABLE "vitals_readings" DROP CONSTRAINT IF EXISTS "vitals_readings_organizationId_fkey";
ALTER TABLE "lab_results" DROP CONSTRAINT IF EXISTS "lab_results_workspaceId_fkey";
ALTER TABLE "lab_results" DROP CONSTRAINT IF EXISTS "lab_results_organizationId_fkey";
ALTER TABLE "documents" DROP CONSTRAINT IF EXISTS "documents_workspaceId_fkey";
ALTER TABLE "documents" DROP CONSTRAINT IF EXISTS "documents_organizationId_fkey";
ALTER TABLE "encounters" DROP CONSTRAINT IF EXISTS "encounters_workspaceId_fkey";
ALTER TABLE "encounters" DROP CONSTRAINT IF EXISTS "encounters_organizationId_fkey";
ALTER TABLE "encounters" DROP COLUMN "organizationId";
ALTER TABLE "diagnoses" DROP CONSTRAINT IF EXISTS "diagnoses_workspaceId_fkey";
ALTER TABLE "diagnoses" DROP CONSTRAINT IF EXISTS "diagnoses_organizationId_fkey";
ALTER TABLE "prescriptions" DROP CONSTRAINT IF EXISTS "prescriptions_workspaceId_fkey";
ALTER TABLE "prescriptions" DROP CONSTRAINT IF EXISTS "prescriptions_organizationId_fkey";
ALTER TABLE "prescription_items" DROP CONSTRAINT IF EXISTS "prescription_items_workspaceId_fkey";
ALTER TABLE "prescription_items" DROP CONSTRAINT IF EXISTS "prescription_items_organizationId_fkey";
ALTER TABLE "addenda" DROP CONSTRAINT IF EXISTS "addenda_workspaceId_fkey";
ALTER TABLE "addenda" DROP CONSTRAINT IF EXISTS "addenda_organizationId_fkey";
ALTER TABLE "booking_types" DROP CONSTRAINT IF EXISTS "booking_types_workspaceId_fkey";
ALTER TABLE "booking_types" DROP CONSTRAINT IF EXISTS "booking_types_organizationId_fkey";
ALTER TABLE "booking_types" DROP COLUMN "organizationId";
ALTER TABLE "booking_type_outlets" DROP CONSTRAINT IF EXISTS "booking_type_outlets_workspaceId_fkey";
ALTER TABLE "booking_type_outlets" DROP CONSTRAINT IF EXISTS "booking_type_outlets_organizationId_fkey";
ALTER TABLE "availability_rules" DROP CONSTRAINT IF EXISTS "availability_rules_workspaceId_fkey";
ALTER TABLE "availability_rules" DROP CONSTRAINT IF EXISTS "availability_rules_organizationId_fkey";
ALTER TABLE "booking_rule_sets" DROP CONSTRAINT IF EXISTS "booking_rule_sets_workspaceId_fkey";
ALTER TABLE "booking_rule_sets" DROP CONSTRAINT IF EXISTS "booking_rule_sets_organizationId_fkey";
ALTER TABLE "time_off" DROP CONSTRAINT IF EXISTS "time_off_workspaceId_fkey";
ALTER TABLE "time_off" DROP CONSTRAINT IF EXISTS "time_off_organizationId_fkey";
ALTER TABLE "appointments" DROP CONSTRAINT IF EXISTS "appointments_workspaceId_fkey";
ALTER TABLE "appointments" DROP CONSTRAINT IF EXISTS "appointments_organizationId_fkey";
ALTER TABLE "appointments" DROP COLUMN "organizationId";
ALTER TABLE "queue_entries" DROP CONSTRAINT IF EXISTS "queue_entries_workspaceId_fkey";
ALTER TABLE "queue_entries" DROP CONSTRAINT IF EXISTS "queue_entries_organizationId_fkey";
ALTER TABLE "queue_entries" DROP COLUMN "organizationId";
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_workspaceId_fkey";
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_organizationId_fkey";
ALTER TABLE "invoices" DROP COLUMN "organizationId";
ALTER TABLE "invoice_items" DROP CONSTRAINT IF EXISTS "invoice_items_workspaceId_fkey";
ALTER TABLE "invoice_items" DROP CONSTRAINT IF EXISTS "invoice_items_organizationId_fkey";
ALTER TABLE "payments" DROP CONSTRAINT IF EXISTS "payments_workspaceId_fkey";
ALTER TABLE "payments" DROP CONSTRAINT IF EXISTS "payments_organizationId_fkey";
ALTER TABLE "subscriptions" DROP CONSTRAINT IF EXISTS "subscriptions_workspaceId_fkey";
ALTER TABLE "subscriptions" DROP CONSTRAINT IF EXISTS "subscriptions_organizationId_fkey";
ALTER TABLE "subscriptions" DROP COLUMN "organizationId";
ALTER TABLE "notification_preferences" DROP CONSTRAINT IF EXISTS "notification_preferences_workspaceId_fkey";
ALTER TABLE "notification_preferences" DROP CONSTRAINT IF EXISTS "notification_preferences_organizationId_fkey";
ALTER TABLE "notification_preferences" DROP COLUMN "organizationId";
ALTER TABLE "audit_logs" DROP CONSTRAINT IF EXISTS "audit_logs_workspaceId_fkey";
ALTER TABLE "audit_logs" DROP CONSTRAINT IF EXISTS "audit_logs_organizationId_fkey";
ALTER TABLE "audit_logs" DROP COLUMN "organizationId";

-- Step 2: the subscription is keyed by its workspace.
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("workspaceId");
DROP INDEX IF EXISTS "subscriptions_workspaceId_idx";

-- Step 3: the organizations table becomes workspaces, keyed by the workspace number.
ALTER TABLE "organizations" RENAME TO "workspaces";
ALTER TABLE "workspaces" DROP CONSTRAINT "organizations_pkey";
ALTER TABLE "workspaces" DROP COLUMN "id";
ALTER TABLE "workspaces" RENAME COLUMN "workspaceId" TO "id";
DROP INDEX IF EXISTS "organizations_workspaceId_key";
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_pkey" PRIMARY KEY ("id");
ALTER INDEX IF EXISTS "organizations_bookingSlug_key" RENAME TO "workspaces_bookingSlug_key";

-- Step 4: every clinic table has a foreign key to workspaces.id.
ALTER TABLE "outlets" ADD CONSTRAINT "outlets_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "membership_outlets" ADD CONSTRAINT "membership_outlets_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "doctor_profiles" ADD CONSTRAINT "doctor_profiles_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "patients" ADD CONSTRAINT "patients_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "patient_accounts" ADD CONSTRAINT "patient_accounts_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "allergies" ADD CONSTRAINT "allergies_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "problems" ADD CONSTRAINT "problems_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "medications" ADD CONSTRAINT "medications_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "vitals_readings" ADD CONSTRAINT "vitals_readings_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "documents" ADD CONSTRAINT "documents_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "diagnoses" ADD CONSTRAINT "diagnoses_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prescription_items" ADD CONSTRAINT "prescription_items_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "addenda" ADD CONSTRAINT "addenda_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "booking_types" ADD CONSTRAINT "booking_types_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "booking_type_outlets" ADD CONSTRAINT "booking_type_outlets_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "availability_rules" ADD CONSTRAINT "availability_rules_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "booking_rule_sets" ADD CONSTRAINT "booking_rule_sets_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "time_off" ADD CONSTRAINT "time_off_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "queue_entries" ADD CONSTRAINT "queue_entries_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payments" ADD CONSTRAINT "payments_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Step 5: keys that used to include the organization now include the workspace.
CREATE UNIQUE INDEX "memberships_workspaceId_profileId_key" ON "memberships"("workspaceId", "profileId");
CREATE UNIQUE INDEX "patients_workspaceId_mrn_key" ON "patients"("workspaceId", "mrn");
CREATE INDEX "patients_workspaceId_fullName_idx" ON "patients"("workspaceId", "fullName");
CREATE INDEX "patients_workspaceId_email_idx" ON "patients"("workspaceId", "email");
CREATE INDEX "encounters_workspaceId_patientId_createdAt_idx" ON "encounters"("workspaceId", "patientId", "createdAt");
CREATE INDEX "booking_types_workspaceId_active_idx" ON "booking_types"("workspaceId", "active");
CREATE INDEX "appointments_workspaceId_startsAt_idx" ON "appointments"("workspaceId", "startsAt");
CREATE UNIQUE INDEX "invoices_workspaceId_number_key" ON "invoices"("workspaceId", "number");
CREATE UNIQUE INDEX "notification_preferences_workspaceId_event_channel_key" ON "notification_preferences"("workspaceId", "event", "channel");
CREATE INDEX "audit_logs_workspaceId_createdAt_idx" ON "audit_logs"("workspaceId", "createdAt");

-- Row-level security stays on for every table (it was enabled in the first migration).
COMMIT;
