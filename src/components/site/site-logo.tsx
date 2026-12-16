import BrandMark, { BRAND_SHORT_NAME } from "@/components/brand/brand-mark";
import { PARENT_NAME } from "@/lib/site";

/** The lockup used everywhere: the mark, then "Health" with "By Rasim Labs" beneath it. Follows light and dark mode. */
export function SiteLogo({ size = 34 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <BrandMark size={size} />
      <span className="flex flex-col leading-none">
        <span className="whitespace-nowrap font-body text-lg font-bold leading-none tracking-tight text-foreground">{BRAND_SHORT_NAME}</span>
        <span className="mt-1 whitespace-nowrap font-mono text-[0.625rem] font-medium uppercase leading-none tracking-[0.16em] text-brand">
          By {PARENT_NAME}
        </span>
      </span>
    </span>
  );
}
