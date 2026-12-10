import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { adminConfigured, hasAdminSession } from "@/lib/admin/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Admin sign-in",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  // The cookie check runs inside Suspense so the page can still be prepared ahead of the request.
  return (
    <Suspense fallback={null}>
      <LoginGate />
    </Suspense>
  );
}

async function LoginGate() {
  if (await hasAdminSession()) redirect("/adminpanel/overview");

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-gutter-md py-gutter-xl">
      <div className="w-full max-w-[400px]">
        <div className="mb-gutter-lg flex items-center gap-gutter-sm">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary font-label text-label-lg text-on-primary">SO</span>
          <div>
            <p className="font-headline text-title-md text-on-surface">Swwasth OS admin</p>
            <p className="font-label text-label-md text-on-surface-variant">Restricted. Authorised staff only.</p>
          </div>
        </div>

        <div className="card-shadow rounded-xl border border-outline-variant bg-surface p-gutter-lg">
          {adminConfigured() ? (
            <LoginForm />
          ) : (
            <p className="font-body text-body-md text-on-surface-variant">
              Admin sign-in isn&apos;t configured. Set ADMIN_EMAIL, ADMIN_PASSWORD_HASH, ADMIN_PASSCODE_HASH and ADMIN_SESSION_SECRET in
              .env.local, then restart the server.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
