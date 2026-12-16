/** Joins class names and skips empty ones. It does not resolve conflicts, so do not pass two classes for one property. */
export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}
