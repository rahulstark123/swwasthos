import type { Metadata } from "next";
import { connection } from "next/server";
import BookingFlow from "@/components/booking/booking-flow";
import { getBookingSeo, getPublicBookingPage } from "@/lib/public-booking";
import { SITE_NAME, absoluteUrl, jsonLd } from "@/lib/site";

// Reads the clinic's live services, doctors and free times, so it cannot be prerendered.
export const instant = false;

type Props = { params: Promise<{ slug: string }> };

/** Each clinic's page has its own title, description and canonical link, so patients find it on Google. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const seo = await getBookingSeo(slug).catch(() => null);
  if (!seo) return { title: "Booking page not found", robots: { index: false, follow: false } };

  const place = seo.outlets[0];
  const where = place ? ` in ${place.branch}${place.address ? `, ${place.address}` : ""}` : "";
  const services = seo.services.slice(0, 4).map((s) => s.name);
  const title = `Book an appointment at ${seo.clinicName}`;
  const description = [
    `Book online at ${seo.clinicName}${where}.`,
    services.length ? `Services: ${services.join(", ")}.` : "",
    seo.services.some((s) => s.video) ? "In-clinic and video consultations." : "",
    "Pick a time that suits you and get instant confirmation.",
  ]
    .filter(Boolean)
    .join(" ")
    .slice(0, 300);
  const path = `/book/${slug}`;

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", locale: "en_IN", siteName: SITE_NAME, url: path, title, description },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function BookPage({ params }: Props) {
  await connection();
  const { slug } = await params;
  const [page, seo] = await Promise.all([getPublicBookingPage(slug), getBookingSeo(slug).catch(() => null)]);

  if (!page) {
    return (
      <div className="mx-auto max-w-md px-gutter-md py-section text-center">
        <p className="font-headline text-headline-md text-on-surface">Booking page not found</p>
        <p className="mt-2 font-body text-body-md text-on-surface-variant">Check the link your clinic shared with you.</p>
      </div>
    );
  }

  // Structured data for local search: the clinic, its branches and bookable services.
  const url = absoluteUrl(`/book/${slug}`);
  const structuredData = seo && {
    "@context": "https://schema.org",
    "@type": "MedicalClinic",
    "@id": `${url}#clinic`,
    name: seo.clinicName,
    url,
    ...(seo.specialities.length ? { knowsAbout: seo.specialities } : {}),
    ...(seo.outlets[0]?.address ? { address: { "@type": "PostalAddress", streetAddress: seo.outlets[0].address, addressCountry: "IN" } } : {}),
    ...(seo.outlets.length > 1
      ? { department: seo.outlets.slice(1).map((o) => ({ "@type": "MedicalClinic", name: `${o.name}, ${o.branch}`, ...(o.address ? { address: { "@type": "PostalAddress", streetAddress: o.address, addressCountry: "IN" } } : {}) })) }
      : {}),
    ...(seo.services.length
      ? {
          makesOffer: seo.services.map((s) => ({
            "@type": "Offer",
            name: s.name,
            ...(s.description ? { description: s.description } : {}),
            price: s.price,
            priceCurrency: seo.currency,
            url,
          })),
        }
      : {}),
    potentialAction: { "@type": "ReserveAction", target: { "@type": "EntryPoint", urlTemplate: url, actionPlatform: ["https://schema.org/DesktopWebPlatform", "https://schema.org/MobileWebPlatform"] }, name: "Book an appointment" },
  };

  return (
    <>
      {structuredData && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }} />}
      <BookingFlow page={page} />
    </>
  );
}
