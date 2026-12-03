import Link from "next/link";
import { Card, CardHeader, Icon, PageHeader } from "../ui";

type Guide = { title: string; summary: string; steps: string[] };

const GUIDES: Guide[] = [
  {
    title: "Register a patient",
    summary: "Add someone to your patient list so you can book, bill and keep their record.",
    steps: [
      "Click New patient in the top right corner.",
      "Enter the patient's name and contact details.",
      "Save. The patient appears in the Patients list and in search.",
    ],
  },
  {
    title: "Create an invoice",
    summary: "Bill a patient for a visit or a service. The invoice also shows on the patient's record.",
    steps: [
      "Open Billing and click New invoice.",
      "Choose the location and the patient from the list.",
      "Add each item with its quantity and price. Add tax if it applies.",
      "If the patient has paid, fill in Payment received now and the method.",
      "Click Create invoice. Open the patient's record and go to Bills to see it.",
    ],
  },
  {
    title: "Set up payments",
    summary: "Choose the UPI ID that receives payments from your patients.",
    steps: [
      "Open Settings and go to Integrations & Payments.",
      "Enter the UPI ID you want payments to go to, and save it.",
    ],
  },
  {
    title: "Switch location",
    summary: "If your clinic has more than one outlet, work on one at a time.",
    steps: [
      "Open the location switcher at the top of the sidebar.",
      "Pick the outlet. The queue, appointments and billing show that outlet's work.",
    ],
  },
  {
    title: "Raise a support ticket",
    summary: "Ask our team for help and follow their replies in one place.",
    steps: [
      "Open Help & more and choose Contact support.",
      "Click New ticket, then add a subject, a category and how urgent it is.",
      "Describe the problem and click Send ticket. Replies appear on the ticket.",
    ],
  },
];

export default function TutorialsView() {
  return (
    <>
      <PageHeader eyebrow="Help" title="Tutorials" description="Short, step-by-step guides for the things you do most in Swwasth OS." />

      {GUIDES.map((g) => (
        <Card key={g.title}>
          <CardHeader title={g.title} />
          <div className="flex flex-col gap-gutter-sm p-gutter-lg">
            <p className="font-body text-body-md text-on-surface-variant">{g.summary}</p>
            <ol className="flex list-decimal flex-col gap-1.5 pl-[1.25rem] font-body text-body-md text-on-surface">
              {g.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </div>
        </Card>
      ))}

      <p className="flex items-center gap-2 font-body text-body-md text-on-surface-variant">
        <Icon name="support_agent" className="text-title-md text-primary" />
        Stuck on something not listed here? <Link href="/support" className="text-primary underline underline-offset-4">Contact support</Link>.
      </p>
    </>
  );
}
