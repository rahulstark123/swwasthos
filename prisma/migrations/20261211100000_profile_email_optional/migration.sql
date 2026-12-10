-- Patients can sign up with a phone number instead of an email, so the profile email may be empty.
-- Unique stays: Postgres allows many empty values in a unique column.
ALTER TABLE "profiles" ALTER COLUMN "email" DROP NOT NULL;
