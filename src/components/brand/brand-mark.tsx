import Image from "next/image";

// The Rasim Labs mark, from public/rasim-labs-logo.svg (a square mark).
// Decorative by default because the wordmark usually sits next to it; pass alt for a standalone logo.
export const BRAND_MARK_SRC = "/rasim-labs-logo.svg";
/** The name in the lockup: "Health" with "By Rasim Labs" beneath it (see components/site/site-logo.tsx). */
export const BRAND_SHORT_NAME = "Health";
const RATIO = 1; // height / width of the mark

export default function BrandMark({ size = 32, className = "", alt = "" }: { size?: number; className?: string; alt?: string }) {
  // The mark is black, so it inverts in dark mode and inside dark areas.
  return <Image src={BRAND_MARK_SRC} alt={alt} width={size} height={Math.round(size * RATIO)} className={`dark:invert ${className}`} />;
}