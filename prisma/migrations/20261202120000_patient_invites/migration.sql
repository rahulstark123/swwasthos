-- One-time codes that link a patient's portal login to their clinic record. Only a hash is stored.
CREATE TABLE "patient_invites" (
    "workspaceId" INTEGER NOT NULL,
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "patientId" UUID NOT NULL,
    "codeHash" TEXT NOT NULL,
    "createdById" UUID NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "usedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_invites_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "patient_invites_codeHash_key" ON "patient_invites"("codeHash");
CREATE INDEX "patient_invites_workspaceId_idx" ON "patient_invites"("workspaceId");
CREATE INDEX "patient_invites_patientId_idx" ON "patient_invites"("patientId");

ALTER TABLE "patient_invites" ADD CONSTRAINT "patient_invites_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "patient_invites" ADD CONSTRAINT "patient_invites_patientId_fkey"
  FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Row-level security on for every new public table (see the init migration).
ALTER TABLE "patient_invites" ENABLE ROW LEVEL SECURITY;
