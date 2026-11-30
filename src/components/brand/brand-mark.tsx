import Image from "next/image";

// The Swwasth OS mark, from public/swwasth-logo.png (the cropped original logo).
// Decorative by default because the wordmark usually sits next to it; pass alt for a standalone logo.
export const BRAND_MARK_SRC = "/swwasth-logo.png";
const RATIO = 260 / 284; // height / width of the cropped mark

export default function BrandMark({ size = 32, className = "", alt = "" }: { size?: number; className?: string; alt?: string }) {
  return <Image src={BRAND_MARK_SRC} alt={alt} width={size} height={Math.round(size * RATIO)} className={className} />;
}