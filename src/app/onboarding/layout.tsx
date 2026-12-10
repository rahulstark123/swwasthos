import type { ReactNode } from "react";
import { PRIVATE_META } from "@/lib/site";
import { Suspense } from "react";
import BrandMark, { BRAND_WORDMARK } from "@/components/brand/brand-mark";
import { SignOutButton } from "@/components/app/account-menu";

// Signed-in areas never appear in search results.
export const metadata = PRIVATE_META;

/** Setup pages sit outside the app shell: no sidebar until the account is ready to use. */
export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-on-surface">
      <header className="sticky top-0 z-40 border-b border-outline-variant bg-surface">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-gutter-md px-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <BrandMark size={28} />
            <span className="font-headline text-title-md tracking-tight">{BRAND_WORDMARK}</span>
          </div>
          <SignOutButton to="/login" label="Sign out" />
        </div>
      </header>
      <main id="main" className="flex flex-1 justify-center px-gutter-md py-gutter-xl md:py-section">
        <div className="w-full max-w-2xl">
          <Suspense fallback={null}>{children}</Suspense>
        </div>
      </main>
    </div>
  );
}
