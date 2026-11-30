-- Clinic workspace number on every clinic table, so data can be filtered per workspace.
-- Existing rows are filled from their parent records. Foreign keys keep the number consistent.

ALTER TABLE "organizations" ADD COLUMN "workspaceId" SERIAL;
CREATE UNIQUE INDEX "organizations_workspaceId_key" ON "organizations"("workspaceId");

-- outlets
ALTER TABLE "outlets" ADD COLUMN "workspaceId" INTEGER;
UPDATE "outlets" AS t SET "workspaceId" = o."workspaceId" FROM "organizations" o WHERE t."organizationId" = o."id";
ALTER TABLE "outlets" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "outlets_workspaceId_idx" ON "outlets"("workspaceId");
ALTER TABLE "outlets" ADD CONSTRAINT "outlets_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- memberships
ALTER TABLE "memberships" ADD COLUMN "workspaceId" INTEGER;
UPDATE "memberships" AS t SET "workspaceId" = o."workspaceId" FROM "organizations" o WHERE t."organizationId" = o."id";
ALTER TABLE "memberships" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "memberships_workspaceId_idx" ON "memberships"("workspaceId");
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- membership_outlets
ALTER TABLE "membership_outlets" ADD COLUMN "workspaceId" INTEGER;
UPDATE "membership_outlets" AS t SET "workspaceId" = p."workspaceId" FROM "memberships" p WHERE t."membershipId" = p."id";
ALTER TABLE "membership_outlets" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "membership_outlets_workspaceId_idx" ON "membership_outlets"("workspaceId");
ALTER TABLE "membership_outlets" ADD CONSTRAINT "membership_outlets_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- doctor_profiles
ALTER TABLE "doctor_profiles" ADD COLUMN "workspaceId" INTEGER;
UPDATE "doctor_profiles" AS t SET "workspaceId" = p."workspaceId" FROM "memberships" p WHERE t."membershipId" = p."id";
ALTER TABLE "doctor_profiles" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "doctor_profiles_workspaceId_idx" ON "doctor_profiles"("workspaceId");
ALTER TABLE "doctor_profiles" ADD CONSTRAINT "doctor_profiles_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- invitations
ALTER TABLE "invitations" ADD COLUMN "workspaceId" INTEGER;
UPDATE "invitations" AS t SET "workspaceId" = o."workspaceId" FROM "organizations" o WHERE t."organizationId" = o."id";
ALTER TABLE "invitations" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "invitations_workspaceId_idx" ON "invitations"("workspaceId");
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- patients
ALTER TABLE "patients" ADD COLUMN "workspaceId" INTEGER;
UPDATE "patients" AS t SET "workspaceId" = o."workspaceId" FROM "organizations" o WHERE t."organizationId" = o."id";
ALTER TABLE "patients" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "patients_workspaceId_idx" ON "patients"("workspaceId");
ALTER TABLE "patients" ADD CONSTRAINT "patients_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- patient_accounts
ALTER TABLE "patient_accounts" ADD COLUMN "workspaceId" INTEGER;
UPDATE "patient_accounts" AS t SET "workspaceId" = p."workspaceId" FROM "patients" p WHERE t."patientId" = p."id";
ALTER TABLE "patient_accounts" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "patient_accounts_workspaceId_idx" ON "patient_accounts"("workspaceId");
ALTER TABLE "patient_accounts" ADD CONSTRAINT "patient_accounts_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- allergies
ALTER TABLE "allergies" ADD COLUMN "workspaceId" INTEGER;
UPDATE "allergies" AS t SET "workspaceId" = p."workspaceId" FROM "patients" p WHERE t."patientId" = p."id";
ALTER TABLE "allergies" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "allergies_workspaceId_idx" ON "allergies"("workspaceId");
ALTER TABLE "allergies" ADD CONSTRAINT "allergies_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- problems
ALTER TABLE "problems" ADD COLUMN "workspaceId" INTEGER;
UPDATE "problems" AS t SET "workspaceId" = p."workspaceId" FROM "patients" p WHERE t."patientId" = p."id";
ALTER TABLE "problems" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "problems_workspaceId_idx" ON "problems"("workspaceId");
ALTER TABLE "problems" ADD CONSTRAINT "problems_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- medications
ALTER TABLE "medications" ADD COLUMN "workspaceId" INTEGER;
UPDATE "medications" AS t SET "workspaceId" = p."workspaceId" FROM "patients" p WHERE t."patientId" = p."id";
ALTER TABLE "medications" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "medications_workspaceId_idx" ON "medications"("workspaceId");
ALTER TABLE "medications" ADD CONSTRAINT "medications_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- vitals_readings
ALTER TABLE "vitals_readings" ADD COLUMN "workspaceId" INTEGER;
UPDATE "vitals_readings" AS t SET "workspaceId" = p."workspaceId" FROM "patients" p WHERE t."patientId" = p."id";
ALTER TABLE "vitals_readings" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "vitals_readings_workspaceId_idx" ON "vitals_readings"("workspaceId");
ALTER TABLE "vitals_readings" ADD CONSTRAINT "vitals_readings_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- lab_results
ALTER TABLE "lab_results" ADD COLUMN "workspaceId" INTEGER;
UPDATE "lab_results" AS t SET "workspaceId" = p."workspaceId" FROM "patients" p WHERE t."patientId" = p."id";
ALTER TABLE "lab_results" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "lab_results_workspaceId_idx" ON "lab_results"("workspaceId");
ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- documents
ALTER TABLE "documents" ADD COLUMN "workspaceId" INTEGER;
UPDATE "documents" AS t SET "workspaceId" = p."workspaceId" FROM "patients" p WHERE t."patientId" = p."id";
ALTER TABLE "documents" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "documents_workspaceId_idx" ON "documents"("workspaceId");
ALTER TABLE "documents" ADD CONSTRAINT "documents_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- encounters
ALTER TABLE "encounters" ADD COLUMN "workspaceId" INTEGER;
UPDATE "encounters" AS t SET "workspaceId" = o."workspaceId" FROM "organizations" o WHERE t."organizationId" = o."id";
ALTER TABLE "encounters" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "encounters_workspaceId_idx" ON "encounters"("workspaceId");
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- diagnoses
ALTER TABLE "diagnoses" ADD COLUMN "workspaceId" INTEGER;
UPDATE "diagnoses" AS t SET "workspaceId" = p."workspaceId" FROM "encounters" p WHERE t."encounterId" = p."id";
ALTER TABLE "diagnoses" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "diagnoses_workspaceId_idx" ON "diagnoses"("workspaceId");
ALTER TABLE "diagnoses" ADD CONSTRAINT "diagnoses_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- prescriptions
ALTER TABLE "prescriptions" ADD COLUMN "workspaceId" INTEGER;
UPDATE "prescriptions" AS t SET "workspaceId" = p."workspaceId" FROM "encounters" p WHERE t."encounterId" = p."id";
ALTER TABLE "prescriptions" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "prescriptions_workspaceId_idx" ON "prescriptions"("workspaceId");
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- prescription_items
ALTER TABLE "prescription_items" ADD COLUMN "workspaceId" INTEGER;
UPDATE "prescription_items" AS t SET "workspaceId" = p."workspaceId" FROM "prescriptions" p WHERE t."prescriptionId" = p."id";
ALTER TABLE "prescription_items" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "prescription_items_workspaceId_idx" ON "prescription_items"("workspaceId");
ALTER TABLE "prescription_items" ADD CONSTRAINT "prescription_items_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- addenda
ALTER TABLE "addenda" ADD COLUMN "workspaceId" INTEGER;
UPDATE "addenda" AS t SET "workspaceId" = p."workspaceId" FROM "encounters" p WHERE t."encounterId" = p."id";
ALTER TABLE "addenda" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "addenda_workspaceId_idx" ON "addenda"("workspaceId");
ALTER TABLE "addenda" ADD CONSTRAINT "addenda_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- booking_types
ALTER TABLE "booking_types" ADD COLUMN "workspaceId" INTEGER;
UPDATE "booking_types" AS t SET "workspaceId" = o."workspaceId" FROM "organizations" o WHERE t."organizationId" = o."id";
ALTER TABLE "booking_types" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "booking_types_workspaceId_idx" ON "booking_types"("workspaceId");
ALTER TABLE "booking_types" ADD CONSTRAINT "booking_types_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- booking_type_outlets
ALTER TABLE "booking_type_outlets" ADD COLUMN "workspaceId" INTEGER;
UPDATE "booking_type_outlets" AS t SET "workspaceId" = p."workspaceId" FROM "booking_types" p WHERE t."bookingTypeId" = p."id";
ALTER TABLE "booking_type_outlets" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "booking_type_outlets_workspaceId_idx" ON "booking_type_outlets"("workspaceId");
ALTER TABLE "booking_type_outlets" ADD CONSTRAINT "booking_type_outlets_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- availability_rules
ALTER TABLE "availability_rules" ADD COLUMN "workspaceId" INTEGER;
UPDATE "availability_rules" AS t SET "workspaceId" = p."workspaceId" FROM "doctor_profiles" p WHERE t."doctorId" = p."id";
ALTER TABLE "availability_rules" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "availability_rules_workspaceId_idx" ON "availability_rules"("workspaceId");
ALTER TABLE "availability_rules" ADD CONSTRAINT "availability_rules_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- booking_rule_sets
ALTER TABLE "booking_rule_sets" ADD COLUMN "workspaceId" INTEGER;
UPDATE "booking_rule_sets" AS t SET "workspaceId" = p."workspaceId" FROM "doctor_profiles" p WHERE t."doctorId" = p."id";
ALTER TABLE "booking_rule_sets" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "booking_rule_sets_workspaceId_idx" ON "booking_rule_sets"("workspaceId");
ALTER TABLE "booking_rule_sets" ADD CONSTRAINT "booking_rule_sets_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- time_off
ALTER TABLE "time_off" ADD COLUMN "workspaceId" INTEGER;
UPDATE "time_off" AS t SET "workspaceId" = p."workspaceId" FROM "doctor_profiles" p WHERE t."doctorId" = p."id";
ALTER TABLE "time_off" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "time_off_workspaceId_idx" ON "time_off"("workspaceId");
ALTER TABLE "time_off" ADD CONSTRAINT "time_off_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- appointments
ALTER TABLE "appointments" ADD COLUMN "workspaceId" INTEGER;
UPDATE "appointments" AS t SET "workspaceId" = o."workspaceId" FROM "organizations" o WHERE t."organizationId" = o."id";
ALTER TABLE "appointments" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "appointments_workspaceId_idx" ON "appointments"("workspaceId");
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- queue_entries
ALTER TABLE "queue_entries" ADD COLUMN "workspaceId" INTEGER;
UPDATE "queue_entries" AS t SET "workspaceId" = o."workspaceId" FROM "organizations" o WHERE t."organizationId" = o."id";
ALTER TABLE "queue_entries" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "queue_entries_workspaceId_idx" ON "queue_entries"("workspaceId");
ALTER TABLE "queue_entries" ADD CONSTRAINT "queue_entries_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- invoices
ALTER TABLE "invoices" ADD COLUMN "workspaceId" INTEGER;
UPDATE "invoices" AS t SET "workspaceId" = o."workspaceId" FROM "organizations" o WHERE t."organizationId" = o."id";
ALTER TABLE "invoices" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "invoices_workspaceId_idx" ON "invoices"("workspaceId");
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- invoice_items
ALTER TABLE "invoice_items" ADD COLUMN "workspaceId" INTEGER;
UPDATE "invoice_items" AS t SET "workspaceId" = p."workspaceId" FROM "invoices" p WHERE t."invoiceId" = p."id";
ALTER TABLE "invoice_items" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "invoice_items_workspaceId_idx" ON "invoice_items"("workspaceId");
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- payments
ALTER TABLE "payments" ADD COLUMN "workspaceId" INTEGER;
UPDATE "payments" AS t SET "workspaceId" = p."workspaceId" FROM "invoices" p WHERE t."invoiceId" = p."id";
ALTER TABLE "payments" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "payments_workspaceId_idx" ON "payments"("workspaceId");
ALTER TABLE "payments" ADD CONSTRAINT "payments_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- subscriptions
ALTER TABLE "subscriptions" ADD COLUMN "workspaceId" INTEGER;
UPDATE "subscriptions" AS t SET "workspaceId" = o."workspaceId" FROM "organizations" o WHERE t."organizationId" = o."id";
ALTER TABLE "subscriptions" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "subscriptions_workspaceId_idx" ON "subscriptions"("workspaceId");
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- notification_preferences
ALTER TABLE "notification_preferences" ADD COLUMN "workspaceId" INTEGER;
UPDATE "notification_preferences" AS t SET "workspaceId" = o."workspaceId" FROM "organizations" o WHERE t."organizationId" = o."id";
ALTER TABLE "notification_preferences" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "notification_preferences_workspaceId_idx" ON "notification_preferences"("workspaceId");
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- audit_logs
ALTER TABLE "audit_logs" ADD COLUMN "workspaceId" INTEGER;
UPDATE "audit_logs" AS t SET "workspaceId" = o."workspaceId" FROM "organizations" o WHERE t."organizationId" = o."id";
ALTER TABLE "audit_logs" ALTER COLUMN "workspaceId" SET NOT NULL;
CREATE INDEX "audit_logs_workspaceId_idx" ON "audit_logs"("workspaceId");
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "organizations"("workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;
