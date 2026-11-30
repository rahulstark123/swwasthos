-- Doctor signature: the drawn or uploaded image, and how it was made.
ALTER TABLE "doctor_profiles" ADD COLUMN "signatureImage" TEXT, ADD COLUMN "signatureMethod" TEXT;
