-- Rename the top plan from "Clinic Pro" to "Max Pro". Keeps any existing subscription rows on the same plan.
ALTER TYPE "Plan" RENAME VALUE 'CLINIC_PRO' TO 'MAX_PRO';
