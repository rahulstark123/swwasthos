-- One login can now be linked to several patient records (one per clinic or doctor).

DROP INDEX "patient_accounts_profileId_key";
CREATE INDEX "patient_accounts_profileId_idx" ON "patient_accounts"("profileId");
