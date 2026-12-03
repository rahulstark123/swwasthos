-- Booking types can take payment through Razorpay, UPI, or both. The clinic's saved UPI details live in payment_settings.
ALTER TABLE "booking_types"
  ADD COLUMN "acceptsRazorpay" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "acceptsUpi" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "upiId" TEXT,
  ADD COLUMN "upiQr" TEXT;

CREATE TABLE "payment_settings" (
    "workspaceId" INTEGER NOT NULL,
    "upiId" TEXT,
    "upiQr" TEXT,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "payment_settings_pkey" PRIMARY KEY ("workspaceId")
);

ALTER TABLE "payment_settings" ADD CONSTRAINT "payment_settings_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Row-level security on for every new public table (see the init migration).
ALTER TABLE "payment_settings" ENABLE ROW LEVEL SECURITY;
