import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Book an appointment | Swwasth OS",
  description: "Choose a service, how you'd like to be seen, and a time that suits you.",
};

// The booking page reads the link's ?type= choice, which needs a Suspense boundary.
export default function BookLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={null}>{children}</Suspense>;
}
