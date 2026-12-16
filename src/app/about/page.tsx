import { PARENT_NAME, pageMeta } from "@/lib/site";
import { Download, ShieldCheck, Stethoscope, Zap } from "lucide-react";
import { LegalLayout, LegalSection, Prose, ToFill } from "@/components/legal/legal-layout";

export const metadata = pageMeta({
  title: "About us",
  description:
    `Meet the team behind HealthOS X Rasim Labs, clinic and hospital management software made in India by ${PARENT_NAME}. Why we exist, what we build, and the principles we follow for clinics, polyclinics and hospitals.`,
  path: "/about",
});

const toc = [
  { id: "why", label: "Why we exist" },
  { id: "what", label: "What we build" },
  { id: "principles", label: "How we build" },
  { id: "status", label: "Where we are today" },
  { id: "contact", label: "Contact" },
];

const principles = [
  { icon: Stethoscope, title: "The clinician decides", text: "Health records, organises and reminds. It does not diagnose, and it does not suggest treatment. Clinical judgement stays with the doctor." },
  { icon: ShieldCheck, title: "Patient data is protected by design", text: "We collect what a clinic needs to run care and billing, we never sell it, and we never use patient records for advertising." },
  { icon: Zap, title: "Fast enough for a busy front desk", text: "Every common task should take a few clicks. Queue, check-in and billing are built for people standing at a counter, not for a demo." },
  { icon: Download, title: "Your data can always leave with you", text: "Clinics can export their records at any time. Leaving should never be the reason you stay." },
];

export default function AboutPage() {
  return (
    <LegalLayout
      eyebrow="About us"
      title="Software that gets out of the way of care"
      intro={
        <p>
          Health by Rasim Labs is practice-management software for independent clinics, polyclinics and hospitals. We bring the front desk, the live queue, billing, reports
          and patient records into one place, so doctors and staff spend their time with patients instead of registers, spreadsheets and chat threads.
        </p>
      }
      toc={toc}
    >
      <LegalSection id="why" title="Why we exist">
        <Prose>
          <p>
            Most clinics still run on a mix of paper, a basic billing app, WhatsApp and a booking phone line. A doctor who works across two branches often has no single
            view of either. Patients wait longer than they should, bills do not match what was delivered, and when the owner asks &ldquo;how did we do this month?&rdquo;
            the answer takes a day to assemble.
          </p>
          <p>
            We think a clinic should be able to run its day from one screen, see every outlet it operates, and trust that the patient information it holds is safe.
            That is the whole product.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="what" title="What we build">
        <Prose>
          <ul>
            <li><strong>Front desk and live queue:</strong> check patients in, see who is waiting, and move them through the room.</li>
            <li><strong>Online booking:</strong> a booking page for each clinic, with booking types, doctor hours and time off.</li>
            <li><strong>Patient records:</strong> visits, vitals, prescriptions, lab results, allergies and documents, with an audit trail of every change.</li>
            <li><strong>Billing:</strong> invoices, payments and receipts, grouped by outlet.</li>
            <li><strong>Reports across outlets:</strong> visits, revenue and doctor performance, filtered by outlet or doctor.</li>
            <li><strong>Patient portal:</strong> patients see their appointments, prescriptions, health record and bills in one place.</li>
            <li><strong>Staff and roles:</strong> decide what each doctor, nurse and receptionist can see and do.</li>
          </ul>
        </Prose>
      </LegalSection>

      <LegalSection id="principles" title="How we build">
        <div className="grid gap-4 sm:grid-cols-2">
          {principles.map((p) => (
            <div key={p.title} className="rounded-2xl border border-border bg-card p-7 shadow-sm">
              <span className="flex size-11 items-center justify-center rounded-lg bg-brand/10 text-brand">
                <p.icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-6 font-semibold text-foreground">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.text}</p>
            </div>
          ))}
        </div>
        <Prose>
          <p>
            We design to a high common standard for health data privacy, including India&apos;s Digital Personal Data Protection Act, 2023, and we will publish the
            details of how we meet it in our <a className="text-primary underline underline-offset-4" href="/privacy">privacy policy</a>.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="status" title="Where we are today">
        <Prose>
          <p>
            Health is in pre-launch. Some features described on this website are still being built, and the security work that goes with a live clinic system
            (database access rules, backups and an independent security review) is completed before we take on paying clinics.
          </p>
          <p>
            We would rather tell you that now than overstate what is live. If you are evaluating us, ask us which features are available today and we will give you a
            straight answer.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="contact" title="Contact">
        <Prose>
          <ul>
            <li><strong>General enquiries:</strong> <ToFill>email address for enquiries</ToFill></li>
            <li><strong>Support for clinics:</strong> sign in and open <a className="text-primary underline underline-offset-4" href="/support">Support</a></li>
            <li><strong>Registered office:</strong> <ToFill>registered office address</ToFill></li>
          </ul>
        </Prose>
      </LegalSection>
    </LegalLayout>
  );
}
