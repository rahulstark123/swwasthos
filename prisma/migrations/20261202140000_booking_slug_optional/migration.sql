-- A clinic can start without a public booking page. It creates one from the Appointments screen.
ALTER TABLE "workspaces" ALTER COLUMN "bookingSlug" DROP NOT NULL;
