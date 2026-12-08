-- What's new entries: the same list for every clinic, written by the Swwasth OS team.
CREATE TYPE "ProductUpdateKind" AS ENUM ('NEW', 'IMPROVED', 'FIXED');

CREATE TABLE "product_updates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "kind" "ProductUpdateKind" NOT NULL DEFAULT 'NEW',
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "publishedOn" DATE NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_updates_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "product_updates_publishedOn_idx" ON "product_updates"("publishedOn");

-- Row-level security on for every new public table (see the init migration).
ALTER TABLE "product_updates" ENABLE ROW LEVEL SECURITY;

-- The entries that were on the What's new page before it was connected to the database.
INSERT INTO "product_updates" ("kind", "title", "body", "publishedOn") VALUES
    ('NEW', 'Support tickets', 'Raise a ticket from Help & more, follow the replies, and mark it resolved once it is sorted.', '2026-12-03'),
    ('NEW', 'Invoices for patients', 'Create an invoice from Billing with a patient from your list. It shows on that patient''s record under Bills.', '2026-12-03'),
    ('NEW', 'Free plan', 'After your trial you can stay on the Free plan, with up to 200 active patients and one location. Paid plans add more.', '2026-12-03'),
    ('IMPROVED', 'Integrations & Payments', 'The Integrations settings are now called Integrations & Payments. Set up payments and video services there.', '2026-12-03'),
    ('NEW', 'Booking types, video links and Google sign-in', 'Offer different kinds of booking, connect video services to them, and sign in with Google.', '2026-12-01'),
    ('FIXED', 'Booking, patient lookup and clinic icon', 'Fixed problems with booking and patient lookup, and the clinic icon in the browser tab.', '2026-12-01');
