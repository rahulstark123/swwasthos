import { faqs, features, specialties } from "@/components/landing/landing-data";
import { PLANS, formatPrice } from "@/lib/plans";
import { PARENT_NAME, PARENT_URL, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, absoluteUrl } from "@/lib/site";

/**
 * /llms.txt: a plain summary of the product for AI assistants and AI search (the llms.txt convention).
 * Built from the same data as the landing page, so it never drifts from what the site says.
 */
export function GET() {
  const body = [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_TAGLINE}. ${SITE_DESCRIPTION}`,
    "",
    `${SITE_NAME} is an initiative by ${PARENT_NAME} (${PARENT_URL}).`,
    "",
    "## What it does",
    ...features.map((f) => `- **${f.title}**: ${f.desc}`),
    "- **Online booking page**: each clinic gets a public link where patients choose a service, in-clinic, video or phone visit, and a free time.",
    "- **Patient portal**: patients see their appointments, prescriptions and bills.",
    "- **Multi-outlet**: one clinic group can run several branches with shared patient records.",
    "",
    "## Who it is for",
    ...specialties.map((s) => `- **${s.label}**: ${s.desc}`),
    "",
    "## Pricing (INR, per month)",
    "Every plan includes unlimited doctors. Every new clinic gets a 7-day free trial, then can stay on the Free plan or buy a paid plan. Plans are priced by active patients (registered or seen in the last 12 months).",
    ...PLANS.map((p) => `- **${p.name}**: ${formatPrice(p.monthly)} billed monthly, or ${formatPrice(p.annual)} per month billed yearly. ${p.tagline}.`),
    "",
    "## Frequently asked questions",
    ...faqs.flatMap((f) => [`### ${f.q}`, f.a, ""]),
    "## Links",
    `- [Home](${absoluteUrl("/")}): product overview, features and pricing`,
    `- [Create a clinic account](${absoluteUrl("/signup")}): start the free trial`,
    `- [About](${absoluteUrl("/about")})`,
    `- [Privacy policy](${absoluteUrl("/privacy")})`,
    `- [Terms and conditions](${absoluteUrl("/terms")})`,
    "",
  ].join("\n");

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=86400" },
  });
}
