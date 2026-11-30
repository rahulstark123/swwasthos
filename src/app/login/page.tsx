import type { Metadata } from "next";
import { Suspense } from "react";
import LoginForm, { LoginFromQuery } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Sign in | Swwasth OS",
};

export default function LoginPage() {
  // The fallback is the normal form, so the page renders fully before the query is read.
  return (
    <Suspense fallback={<LoginForm />}>
      <LoginFromQuery />
    </Suspense>
  );
}
