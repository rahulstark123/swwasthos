import { pageMeta } from "@/lib/site";
import { LegalLayout, LegalSection, Prose, Summary, ToFill } from "@/components/legal/legal-layout";

export const metadata = pageMeta({
  title: "Terms and conditions",
  description:
    "The terms for using Health by Rasim Labs clinic and hospital management software as a clinic, staff member, patient or visitor.",
  path: "/terms",
});

const toc = [
  { id: "summary", label: "The short version" },
  { id: "definitions", label: "Definitions" },
  { id: "eligibility", label: "Who can use Health by Rasim Labs" },
  { id: "accounts", label: "Accounts and access" },
  { id: "clinical", label: "Clinical responsibility" },
  { id: "clinic-data", label: "Clinic data" },
  { id: "fees", label: "Plans, fees and payment" },
  { id: "acceptable-use", label: "Acceptable use" },
  { id: "booking", label: "Online booking" },
  { id: "availability", label: "Availability" },
  { id: "ip", label: "Intellectual property" },
  { id: "termination", label: "Ending the agreement" },
  { id: "disclaimers", label: "Disclaimers" },
  { id: "liability", label: "Limitation of liability" },
  { id: "changes", label: "Changes to these terms" },
  { id: "law", label: "Governing law and disputes" },
  { id: "general", label: "General" },
  { id: "contact", label: "Contact" },
];

export default function TermsPage() {
  return (
    <LegalLayout
      eyebrow="Legal"
      title="Terms and conditions"
      updated="30 November 2026"
      intro={
        <p>
          Please read these terms before you use Health by Rasim Labs. By creating an account, using the software, or booking through a clinic&apos;s page, you agree to them.
          If you use Health by Rasim Labs for a clinic, you agree on the clinic&apos;s behalf and confirm you have authority to do so.
        </p>
      }
      toc={toc}
    >
      <LegalSection id="summary" title="The short version">
        <Summary title="What matters most">
          <ul>
            <li>Health by Rasim Labs is software for running a clinic. It does not diagnose or treat anyone, and it does not replace a doctor&apos;s judgement.</li>
            <li>In an emergency, call your local emergency number. Do not use a booking page or the software for emergencies.</li>
            <li>The clinic owns its data and can export it at any time.</li>
            <li>Keep your sign-in details to yourself, and only give access to people your clinic has authorised.</li>
          </ul>
        </Summary>
      </LegalSection>

      <LegalSection id="definitions" title="Definitions">
        <Prose>
          <ul>
            <li><strong>&ldquo;Health by Rasim Labs&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;:</strong> <ToFill>legal entity name</ToFill>, the company that provides the software and website.</li>
            <li><strong>&ldquo;Clinic&rdquo;:</strong> the independent clinic, polyclinic, hospital or other healthcare business that signs up for Health by Rasim Labs.</li>
            <li><strong>&ldquo;Users&rdquo;:</strong> people the clinic authorises to use the software, such as doctors, nurses, receptionists and administrators.</li>
            <li><strong>&ldquo;Patients&rdquo;:</strong> people whose information the clinic records, including people who book through a clinic&apos;s page or use the patient portal.</li>
            <li><strong>&ldquo;Services&rdquo;:</strong> the Health by Rasim Labs software, booking pages, patient portal, website and support.</li>
            <li><strong>&ldquo;Clinic data&rdquo;:</strong> all information entered into Health by Rasim Labs by or for a clinic, including patient records.</li>
          </ul>
        </Prose>
      </LegalSection>

      <LegalSection id="eligibility" title="Who can use Health by Rasim Labs">
        <Prose>
          <ul>
            <li>Clinic accounts are for healthcare businesses that hold the licences and registrations required by the law where they operate.</li>
            <li>Users must be at least 18 years old and must be authorised by their clinic.</li>
            <li>You must give accurate information when you sign up and keep it up to date.</li>
          </ul>
        </Prose>
      </LegalSection>

      <LegalSection id="accounts" title="Accounts and access">
        <Prose>
          <ul>
            <li>You are responsible for keeping your sign-in details confidential and for all activity under your account.</li>
            <li>Do not share accounts. Each person who uses the software needs their own account so the audit trail stays accurate.</li>
            <li>The clinic&apos;s owner or administrator is responsible for adding and removing staff, and for setting what each role can access.</li>
            <li>Tell us straight away if you think an account has been used without permission.</li>
          </ul>
        </Prose>
      </LegalSection>

      <LegalSection id="clinical" title="Clinical responsibility">
        <Prose>
          <p>
            Health by Rasim Labs is administrative and record-keeping software. It is not a medical device and it does not provide medical advice. The software:
          </p>
          <ul>
            <li>does not diagnose conditions, score risk or recommend medicines, doses or treatment;</li>
            <li>displays clinical information only as the clinic has entered it, and may show alerts such as allergy checks, which do not replace clinical review;</li>
            <li>does not check that a prescription, referral or report is correct.</li>
          </ul>
          <p>
            The clinic and its clinicians remain solely responsible for patient care, clinical decisions, prescriptions and the accuracy of what they record. We are not
            a party to the clinical relationship between a clinic and its patients.
          </p>
          <p>
            Booking pages and the patient portal are not for emergencies. If someone needs urgent care, they should call their local emergency number.
          </p>
          <p>
            Some future features may be subject to additional rules, such as medical device or national health-system requirements. We will say so before those
            features are offered to clinics.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="clinic-data" title="Clinic data">
        <Prose>
          <ul>
            <li>The clinic owns its clinic data. We do not claim ownership of patient records.</li>
            <li>We process clinic data only to provide the Services and as described in our <a className="text-primary underline underline-offset-4" href="/privacy">privacy policy</a> and the data processing agreement the clinic signs with us.</li>
            <li>The clinic is responsible for having a lawful basis to collect patient data, for telling patients how it is used, and for keeping the records it is required by law to keep.</li>
            <li>The clinic can export its data at any time in a common, readable format. <ToFill>export formats</ToFill></li>
          </ul>
        </Prose>
      </LegalSection>

      <LegalSection id="fees" title="Plans, fees and payment">
        <Prose>
          <ul>
            <li>Plans, prices and included features are shown on our pricing page at the time you subscribe. Prices exclude applicable taxes unless we say otherwise.</li>
            <li>Subscriptions renew automatically at the end of each billing period until cancelled.</li>
            <li>We will give at least <ToFill>number of days</ToFill> days&apos; notice before any price change takes effect.</li>
            <li>If a payment fails, we will notify the clinic and may suspend access after <ToFill>number of days</ToFill> days if it is not resolved.</li>
            <li>Refunds follow the refund policy for the plan you chose. <ToFill>refund terms</ToFill></li>
          </ul>
        </Prose>
      </LegalSection>

      <LegalSection id="acceptable-use" title="Acceptable use">
        <Prose>
          <p>You must not use Health by Rasim Labs to:</p>
          <ul>
            <li>break the law, or infringe anyone&apos;s rights;</li>
            <li>store or send malicious code, or try to get around security or access controls;</li>
            <li>probe, scan or test our systems without our written permission;</li>
            <li>copy, reverse-engineer, resell or scrape the software or its data, except as the law allows;</li>
            <li>access another clinic&apos;s data, or pretend to be another person or organisation;</li>
            <li>send unsolicited marketing messages through booking or notification features;</li>
            <li>use the software to discriminate against patients or staff.</li>
          </ul>
          <p>We may suspend access that breaks these rules, and we will tell the clinic why where we can.</p>
        </Prose>
      </LegalSection>

      <LegalSection id="booking" title="Online booking">
        <Prose>
          <p>
            A booking made through a clinic&apos;s page is a request to that clinic. The clinic decides whether to confirm it and sets its own rules for changes,
            cancellations and no-shows. Health by Rasim Labs is only the tool that carries the booking.
          </p>
          <p>
            Booking reminders and calendar files are provided as a convenience. The clinic remains responsible for confirming the appointment time with the patient.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="availability" title="Availability">
        <Prose>
          <p>
            We work hard to keep Health by Rasim Labs available. Planned maintenance will be announced in advance where possible. Service levels, including any uptime
            commitment, are set out in the order form for each paid plan. <ToFill>uptime commitment and support hours</ToFill>
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="ip" title="Intellectual property">
        <Prose>
          <p>
            Health by Rasim Labs, including its software, design, brand and documentation, belongs to us or our licensors. We grant the clinic a non-exclusive, non-transferable
            right to use the software during its subscription, for its own healthcare operations.
          </p>
          <p>The clinic keeps all rights in its clinic data. Feedback you send us may be used to improve the product without payment or attribution.</p>
        </Prose>
      </LegalSection>

      <LegalSection id="termination" title="Ending the agreement">
        <Prose>
          <ul>
            <li>A clinic can cancel at any time from its account settings. Cancellation takes effect at the end of the current billing period.</li>
            <li>We can suspend or end access for a serious or repeated breach of these terms, with notice where possible.</li>
            <li>After the agreement ends, the clinic can export its data for <ToFill>number of days</ToFill> days. After that we delete it, except where the law requires us to keep it.</li>
            <li>The sections on clinical responsibility, clinic data, liability, governing law and payment of fees already due survive the end of the agreement.</li>
          </ul>
        </Prose>
      </LegalSection>

      <LegalSection id="disclaimers" title="Disclaimers">
        <Prose>
          <p>
            To the extent the law allows, Health by Rasim Labs is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;. We do not promise that the Services will be
            uninterrupted or error-free. Features marked as in development may change or be delayed before launch.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="liability" title="Limitation of liability">
        <Prose>
          <p>
            To the extent the law allows, our total liability arising from these terms or the Services is limited to the fees the clinic paid us in the 12 months before
            the event that caused the claim. <ToFill>confirm cap with legal counsel</ToFill>
          </p>
          <p>
            We are not liable for indirect or consequential losses, such as lost profit or lost business, nor for clinical decisions made by a clinic or its staff.
          </p>
          <p>
            Nothing in these terms excludes liability that cannot be excluded by law, including liability for fraud, or for death or personal injury caused by our
            negligence.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="changes" title="Changes to these terms">
        <Prose>
          <p>
            We may update these terms. For material changes we will give clinic account holders at least <ToFill>number of days</ToFill> days&apos; notice by email or in
            the product. Continuing to use the Services after the change takes effect means you accept the new terms.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="law" title="Governing law and disputes">
        <Prose>
          <p>
            These terms are governed by the laws of <ToFill>governing jurisdiction</ToFill>. We will first try to resolve any dispute through good-faith discussion. If
            that fails, the courts at <ToFill>city of competent courts</ToFill> have jurisdiction.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="general" title="General">
        <Prose>
          <ul>
            <li><strong>Entire agreement:</strong> these terms, the order form and the data processing agreement are the whole agreement between us about the Services.</li>
            <li><strong>Severance:</strong> if any part of these terms is found unenforceable, the rest remains in effect.</li>
            <li><strong>Assignment:</strong> a clinic cannot transfer its account without our written consent, except as part of a sale of the whole clinic where the buyer accepts these terms.</li>
            <li><strong>No waiver:</strong> a delay in enforcing a right is not a waiver of that right.</li>
          </ul>
        </Prose>
      </LegalSection>

      <LegalSection id="contact" title="Contact">
        <Prose>
          <ul>
            <li><strong>Legal enquiries:</strong> <a href="mailto:hello@swwasthos.online" className="text-primary underline underline-offset-4">hello@swwasthos.online</a></li>
            <li><strong>Support:</strong> <a href="mailto:support@swwasthos.online" className="text-primary underline underline-offset-4">support@swwasthos.online</a></li>
            <li><strong>Registered office:</strong> <ToFill>registered office address</ToFill></li>
          </ul>
        </Prose>
      </LegalSection>
    </LegalLayout>
  );
}
