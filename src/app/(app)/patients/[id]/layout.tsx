import type { ReactNode } from "react";

// The record itself is a client page, so its browser-tab title is set here.
export const metadata = { title: "Patient record" };

export default function PatientRecordLayout({ children }: { children: ReactNode }) {
  return children;
}
