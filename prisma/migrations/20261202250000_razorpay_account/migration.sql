-- A clinic's own Razorpay account. One row per clinic; the key secret is encrypted before it is stored.
CREATE TABLE "razorpay_accounts" (
    "workspaceId" INTEGER NOT NULL,
    "keyId" TEXT NOT NULL,
    "keySecret" BYTEA NOT NULL,
    "mode" TEXT NOT NULL,
    "connectedBy" UUID NOT NULL,
    "connectedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "razorpay_accounts_pkey" PRIMARY KEY ("workspaceId")
);

ALTER TABLE "razorpay_accounts" ADD CONSTRAINT "razorpay_accounts_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Row-level security on for every new public table (see the init migration).
ALTER TABLE "razorpay_accounts" ENABLE ROW LEVEL SECURITY;
