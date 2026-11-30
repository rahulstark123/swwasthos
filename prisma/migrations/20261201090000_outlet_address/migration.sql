-- Structured location address. Country-specific parts (state, PIN code, ZIP, and so on) are stored separately,
-- and the formatted line in "address" is kept for display and printing.
ALTER TABLE "outlets" ADD COLUMN "addressLine1" TEXT,
  ADD COLUMN "addressLine2" TEXT,
  ADD COLUMN "city" TEXT,
  ADD COLUMN "region" TEXT,
  ADD COLUMN "postalCode" TEXT,
  ADD COLUMN "countryCode" CHAR(2),
  ADD COLUMN "latitude" DOUBLE PRECISION,
  ADD COLUMN "longitude" DOUBLE PRECISION;
