-- Indexes for the dashboard, queue, follow-ups, billing and assistant queries. Additive only: no data changes.
CREATE INDEX IF NOT EXISTS "patients_workspaceId_createdAt_idx" ON "patients"("workspaceId", "createdAt");
CREATE INDEX IF NOT EXISTS "encounters_workspaceId_followUpOn_idx" ON "encounters"("workspaceId", "followUpOn");
CREATE INDEX IF NOT EXISTS "appointments_workspaceId_status_startsAt_idx" ON "appointments"("workspaceId", "status", "startsAt");
CREATE INDEX IF NOT EXISTS "queue_entries_workspaceId_serviceDate_status_idx" ON "queue_entries"("workspaceId", "serviceDate", "status");
CREATE INDEX IF NOT EXISTS "invoices_workspaceId_status_issuedAt_idx" ON "invoices"("workspaceId", "status", "issuedAt");
CREATE INDEX IF NOT EXISTS "payments_workspaceId_paidAt_idx" ON "payments"("workspaceId", "paidAt");
