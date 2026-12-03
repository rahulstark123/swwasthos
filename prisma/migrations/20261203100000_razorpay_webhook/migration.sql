-- Razorpay webhook: the address Razorpay calls when a payment is captured, and the secret that signs each call.
ALTER TABLE "razorpay_accounts"
  ADD COLUMN "webhookToken" TEXT,
  ADD COLUMN "webhookSecret" BYTEA;

CREATE UNIQUE INDEX "razorpay_accounts_webhookToken_key" ON "razorpay_accounts"("webhookToken");
