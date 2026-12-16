/** Class names shared by the public pages. They follow the Rasim Labs site, so both sites look like one family. */

export const focusRing = "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** Small monospace label above a section title. */
export const eyebrow = "font-mono text-sm uppercase tracking-widest text-brand";

/** Section title in the light serif. */
export const sectionTitle =
  "mt-4 text-balance font-display text-4xl font-light leading-[1.1] tracking-[-0.01em] text-foreground sm:text-5xl";

const button =
  "group inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-colors duration-200 outline-none focus-visible:ring-[3px]";

export const brandButton = `${button} bg-brand text-brand-foreground hover:bg-brand/90 focus-visible:ring-ring/50`;
export const outlineButton = `${button} border border-border bg-background/70 text-foreground backdrop-blur hover:bg-accent focus-visible:ring-ring/50`;
/** White button for cobalt and navy bands. */
export const whiteButton = `${button} bg-white text-cobalt-900 hover:bg-cobalt-50 focus-visible:ring-white/70`;

/** Arrow inside a button: moves a little on hover. */
export const buttonArrow = "size-4 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none";
