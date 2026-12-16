import { pageMeta } from "@/lib/site";
import { Suspense } from "react";
import LoginForm, { LoginFromQuery } from "@/components/auth/login-form";

export const metadata = pageMeta({
  title: "Sign in",
  description:
    "Sign in to Health by Rasim Labs to manage your clinic's OPD queue, appointments, prescriptions and billing, or to see your own health records as a patient.",
  path: "/login",
});

export default function LoginPage() {
  // The fallback is the normal form, so the page renders fully before the query is read.
  return (
    <Suspense fallback={<LoginForm />}>
      <LoginFromQuery />
    </Suspense>
  );
}
