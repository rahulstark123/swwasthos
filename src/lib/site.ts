/**
 * One place for the public site's address, name and search descriptions. Used by metadata, the
 * sitemap, robots.txt, structured data and llms.txt, so they never disagree.
 */

/** The live address. Override with NEXT_PUBLIC_SITE_URL (for example on a preview deployment). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.swwasthos.online").replace(/\/+$/, "");

export const SITE_NAME = "Swwasth OS";

export const SITE_TAGLINE = "Clinic and hospital management software for India";

/** Home page title: the brand plus the searches it should rank for. */
export const HOME_TITLE = `Clinic & Hospital Management Software in India | ${SITE_NAME}`;

export const SITE_DESCRIPTION =
  "Swwasth OS is clinic and hospital management software built for India. Run OPD token queues, online appointment booking, digital prescriptions, patient records, billing and follow-ups for clinics, polyclinics and hospitals, from one simple, secure app.";

export const SITE_KEYWORDS = [
  "clinic management software",
  "clinic management software India",
  "hospital management software",
  "hospital management system",
  "polyclinic software",
  "OPD management software",
  "patient queue management",
  "token system for clinic",
  "online doctor appointment booking",
  "doctor appointment software",
  "digital prescription software",
  "e-prescription software India",
  "electronic medical records",
  "EMR software India",
  "patient management system",
  "medical billing software",
  "dental clinic software",
  "dermatology clinic software",
  "practice management software",
  "healthcare software India",
];

/** Absolute URL for a path on the site. */
export const absoluteUrl = (path = "/") => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

/** Private areas: signed-in app, patient portal, setup steps and APIs. Never indexed. */
export const PRIVATE_PATHS = [
  "/api/",
  "/auth/",
  "/dashboard",
  "/queue",
  "/appointments",
  "/patients",
  "/billing",
  "/reports",
  "/staff",
  "/settings",
  "/support",
  "/portal",
  "/onboarding",
  "/signup/clinic-details",
];

/** Serialises structured data for a <script type="application/ld+json"> tag, escaping "<" against injection. */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

/**
 * Metadata for a public page: its own canonical address and share card, so search engines and social
 * previews show the right title, description and link for each page.
 */
export function pageMeta({ title, description, path }: { title: string; description: string; path: string }) {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website" as const, locale: "en_IN", siteName: SITE_NAME, url: path, title: `${title} | ${SITE_NAME}`, description },
    twitter: { card: "summary_large_image" as const, title: `${title} | ${SITE_NAME}`, description },
  };
}

/** For the signed-in app, patient portal and setup steps: never shown in search results. */
export const PRIVATE_META = { robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } } };
