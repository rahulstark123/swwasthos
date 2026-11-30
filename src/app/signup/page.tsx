import type { Metadata } from "next";
import { Suspense } from "react";
import SignupForm, { SignupFromQuery } from "@/components/auth/signup-form";

export const metadata: Metadata = {
  title: "Create account | Swwasth OS",
};

export default function SignupPage() {
  // The fallback is the clinic form, so the page renders fully before the query is read.
  return (
    <Suspense fallback={<SignupForm />}>
      <SignupFromQuery />
    </Suspense>
  );
}
