-- Opening hours as per-day sessions. "openDays" and "hoursLabel" are still kept for lists and display.
ALTER TABLE "outlets" ADD COLUMN "openingHours" JSONB;
