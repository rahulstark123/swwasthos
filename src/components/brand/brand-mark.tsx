import Image from "next/image";

// The Rasim Labs mark, from public/rasim-labs-logo.svg (a square mark).
// Decorative by default because the wordmark usually sits next to it; pass alt for a standalone logo.
export const BRAND_MARK_SRC = "/rasim-labs-logo.svg";
/** The name shown next to the mark everywhere in the product. */
export const BRAND_WORDMARK = "HealthOS X Rasim Labs";
const RATIO = 1; // height / width of the mark

export default function BrandMark({ size = 32, className = "", alt = "" }: { size?: number; className?: string; alt?: string }) {
  return <Image src={BRAND_MARK_SRC} alt={alt} width={size} height={Math.round(size * RATIO)} className={className} />;
}