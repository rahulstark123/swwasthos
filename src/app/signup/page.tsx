import { pageMeta } from "@/lib/site";
import { Suspense } from "react";
import SignupForm, { SignupFromQuery } from "@/components/auth/signup-form";

export const metadata = pageMeta({
  title: "Create a free clinic account",
  description:
    "Start with Health by Rasim Labs: set up your clinic in minutes with a 7-day free trial. OPD token queue, online booking, digital prescriptions and billing for doctors, clinics and hospitals in India.",
  path: "/signup",
});

export default function SignupPage() {
  // The fallback is the clinic form, so the page renders fully before the query is read.
  return (
    <Suspense fallback={<SignupForm />}>
      <SignupFromQuery />
    </Suspense>
  );
}
