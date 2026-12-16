"use client";

/**
 * Switches light and dark mode by toggling the `dark` class on <html> and remembering the choice.
 * The first paint is set by the inline script in app/layout.tsx, so there is no flash.
 */
export function ThemeToggle({ className = "size-10" }: { className?: string }) {
  function toggleTheme() {
    const isDark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem("theme", isDark ? "dark" : "light");
    } catch {
      // Storage can be blocked (private mode); the toggle still works for this visit.
    }
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle dark mode"
      className={`inline-flex cursor-pointer items-center justify-center rounded-full text-on-surface outline-none transition-colors duration-state-change hover:bg-on-surface/[0.07] focus-visible:ring-[3px] focus-visible:ring-emerald/50 ${className}`}
    >
      {/* Sun in dark mode (switch to light), moon in light mode (switch to dark). Stroke only, per the style guide. */}
      <svg aria-hidden="true" viewBox="0 0 24 24" className="hidden size-4 dark:block" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
      </svg>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 dark:hidden" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
      </svg>
    </button>
  );
}
