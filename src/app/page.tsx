import type { Metadata } from "next";
import LandingPage from "@/components/landing/landing-page";
import TawkChat from "@/components/landing/tawk-chat";
import { faqs, features } from "@/components/landing/landing-data";
import { PLANS } from "@/lib/plans";
import { HOME_TITLE, PARENT_LOGO_PATH, PARENT_NAME, PARENT_URL, SITE_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl, jsonLd } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "en_IN", siteName: SITE_NAME, url: "/", title: HOME_TITLE, description: SITE_DESCRIPTION },
};

/**
 * Structured data for Google rich results and AI answers: who makes the product, what it is, what it
 * costs, and answers to common questions. Every value comes from the same data the page shows.
 */
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: { "@type": "ImageObject", url: absoluteUrl(PARENT_LOGO_PATH), width: 512, height: 512 },
      parentOrganization: { "@type": "Organization", name: PARENT_NAME, url: PARENT_URL, logo: absoluteUrl(PARENT_LOGO_PATH) },
      areaServed: { "@type": "Country", name: "India" },
      contactPoint: [{ "@type": "ContactPoint", contactType: "customer support", email: "support@swwasthos.online", availableLanguage: ["English"] }],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      inLanguage: "en-IN",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#software`,
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      applicationCategory: "HealthApplication",
      applicationSubCategory: "Clinic and hospital management software",
      operatingSystem: "Web browser (works on phones, tablets and computers)",
      inLanguage: "en-IN",
      publisher: { "@id": `${SITE_URL}/#organization` },
      featureList: features.map((f) => `${f.title}: ${f.desc}`),
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: "INR",
        lowPrice: Math.min(...PLANS.map((p) => p.annual)),
        highPrice: Math.max(...PLANS.map((p) => p.monthly)),
        offerCount: PLANS.length,
        offers: PLANS.map((p) => ({
          "@type": "Offer",
          name: `${SITE_NAME} ${p.name}`,
          description: p.tagline,
          price: p.monthly,
          priceCurrency: "INR",
          url: absoluteUrl("/signup"),
          priceSpecification: { "@type": "UnitPriceSpecification", price: p.monthly, priceCurrency: "INR", unitCode: "MON", referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: "MON" } },
        })),
      },
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq`,
      mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }} />
      <LandingPage />
      <TawkChat />
    </>
  );
}
