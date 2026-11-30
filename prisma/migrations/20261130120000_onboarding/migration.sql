-- Clinic onboarding: facility type on the clinic, and the time setup was finished on each membership.
CREATE TYPE "FacilityType" AS ENUM ('INDEPENDENT_CLINIC', 'POLYCLINIC', 'HOSPITAL');

ALTER TABLE "organizations" ADD COLUMN "facilityType" "FacilityType";
ALTER TABLE "memberships" ADD COLUMN "onboardedAt" TIMESTAMPTZ(6);

-- Patient onboarding: health and contact details a patient gives when setting up their account.
CREATE TABLE "patient_intakes" (
    "profileId" UUID NOT NULL,
    "dateOfBirth" DATE,
    "sex" "Sex" NOT NULL DEFAULT 'UNKNOWN',
    "phone" TEXT NOT NULL,
    "bloodGroup" TEXT,
    "city" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "emergencyName" TEXT NOT NULL,
    "emergencyRelation" TEXT NOT NULL,
    "emergencyPhone" TEXT NOT NULL,
    "allergies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "conditions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "medications" TEXT,
    "consentCare" BOOLEAN NOT NULL DEFAULT false,
    "consentRecords" BOOLEAN NOT NULL DEFAULT false,
    "consentMarketing" BOOLEAN NOT NULL DEFAULT false,
    "consentVersion" TEXT NOT NULL DEFAULT '2026-11',
    "completedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "patient_intakes_pkey" PRIMARY KEY ("profileId")
);

ALTER TABLE "patient_intakes" ADD CONSTRAINT "patient_intakes_profileId_fkey"
    FOREIGN KEY ("profileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Row-level security on the new table, matching the rest of the public schema.
ALTER TABLE "patient_intakes" ENABLE ROW LEVEL SECURITY;
