-- Subscription payments taken through Razorpay. One row per order.
CREATE TYPE "BillingTxStatus" AS ENUM ('CREATED', 'PAID', 'FAILED');

CREATE TABLE "billing_transactions" (
    "workspaceId" INTEGER NOT NULL,
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "profileId" UUID NOT NULL,
    "plan" "Plan" NOT NULL,
    "cycle" "BillingCycle" NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "status" "BillingTxStatus" NOT NULL DEFAULT 'CREATED',
    "provider" TEXT NOT NULL DEFAULT 'razorpay',
    "providerOrderId" TEXT NOT NULL,
    "providerPaymentId" TEXT,
    "periodEnd" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMPTZ(6),

    CONSTRAINT "billing_transactions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "billing_transactions_providerOrderId_key" ON "billing_transactions"("providerOrderId");
CREATE UNIQUE INDEX "billing_transactions_providerPaymentId_key" ON "billing_transactions"("providerPaymentId");
CREATE INDEX "billing_transactions_workspaceId_createdAt_idx" ON "billing_transactions"("workspaceId", "createdAt");

ALTER TABLE "billing_transactions" ADD CONSTRAINT "billing_transactions_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Row-level security on for every new public table (see the init migration).
ALTER TABLE "billing_transactions" ENABLE ROW LEVEL SECURITY;
