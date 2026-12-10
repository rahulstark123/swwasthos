-- Optional mobile number on demo requests (country code plus number).
ALTER TABLE "demo_requests" ADD COLUMN "phone" TEXT;
