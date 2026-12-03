-- Visits booked with "pay online" carry their payment: Razorpay, or a UPI payment the clinic checks.
CREATE TYPE "AppointmentPaymentStatus" AS ENUM ('NOT_REQUIRED', 'AWAITING_PAYMENT', 'PROOF_SUBMITTED', 'PAID');
CREATE TYPE "OnlinePaymentMethod" AS ENUM ('RAZORPAY', 'UPI');

ALTER TABLE "appointments"
  ADD COLUMN "paymentStatus" "AppointmentPaymentStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
  ADD COLUMN "paymentMethod" "OnlinePaymentMethod",
  ADD COLUMN "paymentAmount" DECIMAL(12,2),
  ADD COLUMN "paymentCurrency" CHAR(3),
  ADD COLUMN "paymentTokenHash" TEXT,
  ADD COLUMN "razorpayOrderId" TEXT,
  ADD COLUMN "razorpayPaymentId" TEXT,
  ADD COLUMN "paymentProof" TEXT,
  ADD COLUMN "paymentReference" TEXT,
  ADD COLUMN "paymentProofAt" TIMESTAMPTZ(6),
  ADD COLUMN "paymentReceivedAt" TIMESTAMPTZ(6),
  ADD COLUMN "paymentReceivedById" UUID;

CREATE UNIQUE INDEX "appointments_paymentTokenHash_key" ON "appointments"("paymentTokenHash");
CREATE UNIQUE INDEX "appointments_razorpayOrderId_key" ON "appointments"("razorpayOrderId");
CREATE INDEX "appointments_workspaceId_paymentStatus_idx" ON "appointments"("workspaceId", "paymentStatus");
