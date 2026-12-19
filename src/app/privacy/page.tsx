import { pageMeta } from "@/lib/site";
import { LegalLayout, LegalSection, Prose, Summary, ToFill } from "@/components/legal/legal-layout";

export const metadata = pageMeta({
  title: "Privacy policy",
  description:
    "How Health by Rasim Labs collects, protects and uses clinic, patient, staff and website data, and how to exercise your data rights.",
  path: "/privacy",
});

const toc = [
  { id: "summary", label: "The short version" },
  { id: "roles", label: "Who is responsible for what" },
  { id: "collect", label: "What we collect" },
  { id: "health", label: "Health information" },
  { id: "use", label: "How we use information" },
  { id: "share", label: "Who we share it with" },
  { id: "security", label: "How we protect it" },
  { id: "retention", label: "How long we keep it" },
  { id: "rights", label: "Your rights" },
  { id: "children", label: "Children" },
  { id: "cookies", label: "Cookies and browser storage" },
  { id: "transfers", label: "Where data is stored" },
  { id: "breach", label: "If something goes wrong" },
  { id: "changes", label: "Changes to this policy" },
  { id: "contact", label: "Contact and grievances" },
];

export default function PrivacyPage() {
  return (
    <LegalLayout
      eyebrow="Legal"
      title="Privacy policy"
      updated="30 November 2026"
      intro={
        <p>
          This policy explains what personal data Health by Rasim Labs handles, why, and what choices you have. Patient records are held on behalf of the clinic that treats
          the patient, and this policy describes how we look after them for that clinic.
        </p>
      }
      toc={toc}
    >
      <LegalSection id="summary" title="The short version">
        <Summary title="In plain language">
          <ul>
            <li>Clinics own their patient records. We store and process them only on the clinic&apos;s instructions.</li>
            <li>We never sell personal data, and we never use patient records for advertising.</li>
            <li>We do not use patient records to train AI or machine-learning models.</li>
            <li>We collect the least data needed to run the service, and we say what we collect.</li>
            <li>Staff can only see the records their role allows, and every view or change is logged.</li>
            <li>You can ask for access, correction or deletion. For patient records, start with your clinic, because it holds them.</li>
          </ul>
        </Summary>
      </LegalSection>

      <LegalSection id="roles" title="Who is responsible for what">
        <Prose>
          <p>
            Data protection law separates the organisation that decides why and how personal data is used from the organisation that handles it on that
            organisation&apos;s behalf. Under India&apos;s Digital Personal Data Protection Act, 2023 (&ldquo;DPDP Act&rdquo;) these are the <strong>Data Fiduciary</strong>{" "}
            and the <strong>Data Processor</strong>. Our roles are:
          </p>
          <ul>
            <li>
              <strong>Patient and clinic records</strong> (patient profiles, visits, prescriptions, lab results, bills, documents): the clinic is the Data Fiduciary
              and Health by Rasim Labs is its Data Processor. We act on the clinic&apos;s instructions, under a data processing agreement signed with each clinic.
            </li>
            <li>
              <strong>Our own data</strong> (clinic account holders, website visitors, enquiries and support tickets): Health by Rasim Labs decides how this data is used and is
              responsible for it.
            </li>
          </ul>
          <p>
            Clinics are responsible for telling their patients what they collect and why, and for having a lawful basis to collect patient data. We help them do this
            with the notices and consent tools in the product.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="collect" title="What we collect">
        <Prose>
          <h3>Clinic staff accounts</h3>
          <ul>
            <li>Name, work email, phone number and role (for example doctor, receptionist or clinic owner).</li>
            <li>Clinic name, outlets, and the doctors and staff you add.</li>
            <li>Sign-in details. Passwords are handled by our authentication provider and are stored only as a one-way hash. We never see your password in plain text.</li>
          </ul>
          <h3>Clinic data entered into Health by Rasim Labs</h3>
          <ul>
            <li>Patient details the clinic records: name, date of birth, sex, contact details, address, emergency contact and identity numbers if the clinic uses them.</li>
            <li>Clinical information: allergies, problems, medications, vitals, visit notes, diagnoses, prescriptions, lab results and uploaded documents.</li>
            <li>Billing information: invoices, payments and receipts. We do not store card numbers.</li>
            <li>Appointments, queue entries and the audit trail of who viewed or changed each record.</li>
          </ul>
          <h3>Online booking</h3>
          <ul>
            <li>When someone books through a clinic&apos;s booking page: name, phone number, email (optional), the booking type and time chosen, and the reason for visit if they add one.</li>
          </ul>
          <h3>Patient portal</h3>
          <ul>
            <li>Sign-in details and the appointments, prescriptions, records and bills that the clinic has shared with the patient.</li>
          </ul>
          <h3>Website and technical data</h3>
          <ul>
            <li>Enquiries, demo requests and support tickets you send us.</li>
            <li>Device and browser type, approximate location from your IP address, and the times you signed in. We use these for security, not for advertising.</li>
          </ul>
        </Prose>
      </LegalSection>

      <LegalSection id="health" title="Health information">
        <Prose>
          <p>
            Health information is sensitive personal data. We treat all patient clinical content as sensitive, restrict access to it by role, and do not copy it into
            analytics, logs or support emails. When you contact support, please describe problems without including full patient names or clinical details.
          </p>
          <p>
            Health by Rasim Labs does not make automated medical decisions. It does not diagnose, score risk or recommend treatment from patient data.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="use" title="How we use information">
        <Prose>
          <ul>
            <li>To provide the service: sign-in, scheduling, the queue, billing, records, reports and the patient portal.</li>
            <li>To keep the service secure: detecting unusual sign-ins, preventing misuse and keeping the audit trail.</li>
            <li>To support you: answering enquiries and support tickets.</li>
            <li>To improve the product, using aggregated, de-identified usage figures. These never include clinical content.</li>
            <li>To meet legal duties, for example tax records and lawful requests from authorities.</li>
          </ul>
          <p>
            We do not use personal data for advertising, we do not sell it, and we do not build profiles of patients for anyone else.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="share" title="Who we share it with">
        <Prose>
          <p>We share data only with the parties needed to run the service, and only under contracts that require them to protect it:</p>
        </Prose>
        <div className="overflow-x-auto rounded-md border border-outline-variant">
          <table className="w-full min-w-[520px] text-left font-body text-body-md">
            <thead className="bg-background font-label text-label-md text-on-surface-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm font-semibold">Provider</th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-semibold">What they do</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant text-on-surface">
              <tr>
                <td className="px-gutter-md py-gutter-sm align-top">Supabase</td>
                <td className="px-gutter-md py-gutter-sm">Database, sign-in and file storage. Region: <ToFill>to confirm before launch</ToFill></td>
              </tr>
              <tr>
                <td className="px-gutter-md py-gutter-sm align-top">Email delivery provider</td>
                <td className="px-gutter-md py-gutter-sm">Sends booking confirmations, reminders and support replies. <ToFill>provider name</ToFill></td>
              </tr>
              <tr>
                <td className="px-gutter-md py-gutter-sm align-top">Payment provider</td>
                <td className="px-gutter-md py-gutter-sm">Collects subscription payments. Card details go directly to the provider. <ToFill>provider name</ToFill></td>
              </tr>
              <tr>
                <td className="px-gutter-md py-gutter-sm align-top">Hosting provider</td>
                <td className="px-gutter-md py-gutter-sm">Runs the website and application. <ToFill>provider name</ToFill></td>
              </tr>
            </tbody>
          </table>
        </div>
        <Prose>
          <p>
            We may also disclose data where the law requires it, for example to comply with a valid court order. We will tell the clinic or the person concerned
            before doing so, unless the law prevents it.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="security" title="How we protect it">
        <Prose>
          <ul>
            <li>Data is encrypted in transit with TLS and encrypted at rest by our database provider.</li>
            <li>Access is limited by role, and database-level security rules stop one clinic&apos;s data from appearing in another clinic&apos;s account.</li>
            <li>Every view and change to a patient record is written to an audit log that cannot be edited through the application.</li>
            <li>Staff access is removed when a person leaves the clinic. Clinic owners manage this in Settings.</li>
            <li>Backups are taken regularly and tested. <ToFill>backup frequency and retention</ToFill></li>
            <li>An independent security review is completed before we onboard paying clinics. <ToFill>date of review</ToFill></li>
          </ul>
          <p>No system is perfectly secure. If you believe you have found a security problem, please tell us straight away at the contact address below.</p>
        </Prose>
      </LegalSection>

      <LegalSection id="retention" title="How long we keep it">
        <Prose>
          <ul>
            <li><strong>Account data:</strong> for as long as the account is active, and for a short period afterwards to deal with billing and disputes.</li>
            <li>
              <strong>Clinical records:</strong> kept for the period the clinic sets, which must meet the medical record rules that apply to the clinic. We do not
              delete clinical records that the law requires the clinic to keep.
            </li>
            <li><strong>Booking data:</strong> kept by the clinic and removed on request, unless it is part of a medical record.</li>
            <li><strong>After a clinic cancels:</strong> the clinic can export all its data. We then delete it within <ToFill>number of days</ToFill>, except where the law requires us to keep it.</li>
            <li><strong>Backups:</strong> deleted data drops out of backups within <ToFill>number of days</ToFill>.</li>
          </ul>
        </Prose>
      </LegalSection>

      <LegalSection id="rights" title="Your rights">
        <Prose>
          <p>Under the DPDP Act you can ask us, or the clinic that holds your data, to:</p>
          <ul>
            <li>Tell you what personal data is held about you and how it is being processed.</li>
            <li>Correct or update inaccurate or incomplete data.</li>
            <li>Erase data that is no longer needed, unless the law requires us to keep it.</li>
            <li>Withdraw consent you have given. Withdrawing consent will not affect anything done before you withdrew it.</li>
            <li>Name someone to exercise your rights if you are unable to do so yourself.</li>
            <li>Raise a grievance and have it resolved within the time the law allows.</li>
          </ul>
          <p>
            <strong>For patient records</strong>, contact the clinic first. It holds the records and decides what changes are made. We will help the clinic respond
            quickly. <strong>For everything else</strong>, write to us at the address below.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="children" title="Children">
        <Prose>
          <p>
            Clinics treat children, and records for minors are kept with the details of a parent or guardian. Consent for a child&apos;s data is given by a parent or
            lawful guardian. We do not knowingly collect a child&apos;s personal data from a child without that consent, and we do not show children targeted content.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="cookies" title="Cookies and browser storage">
        <Prose>
          <p>We use only the storage the product needs to work:</p>
          <ul>
            <li><strong>Essential cookies:</strong> keep you signed in and protect your session. The product cannot work without them.</li>
            <li>
              <strong>Preferences in your browser:</strong> your chosen clinic outlet and time zone, kept on your device. They are never sent to us as tracking data.
            </li>
          </ul>
          <p>We do not use advertising cookies or third-party tracking cookies on the product or on this website.</p>
        </Prose>
      </LegalSection>

      <LegalSection id="transfers" title="Where data is stored">
        <Prose>
          <p>
            Data is stored in <ToFill>region of primary database and backups</ToFill>. If any provider stores or accesses data outside India, we use contracts and
            safeguards that meet the requirements of the DPDP Act and of any rule that applies to the clinic.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="breach" title="If something goes wrong">
        <Prose>
          <p>
            If a personal data breach affects your data, we will tell the affected clinic without undue delay, explain what happened and what data was involved,
            and tell you what we are doing about it. Where the law requires us to report a breach to the Data Protection Board of India or another authority, we will do
            so within the time the law sets.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="changes" title="Changes to this policy">
        <Prose>
          <p>
            We will update this page when our practices change and show the new date at the top. For significant changes, we will tell clinic account holders by email
            or in the product before the change takes effect.
          </p>
        </Prose>
      </LegalSection>

      <LegalSection id="contact" title="Contact and grievances">
        <Prose>
          <ul>
            <li><strong>Privacy questions and requests:</strong> <a href="mailto:support@swwasthos.online" className="text-primary underline underline-offset-4">support@swwasthos.online</a></li>
            <li><strong>General enquiries:</strong> <a href="mailto:hello@swwasthos.online" className="text-primary underline underline-offset-4">hello@swwasthos.online</a></li>
            <li><strong>Grievance Officer:</strong> <ToFill>name and designation</ToFill>, <ToFill>postal address</ToFill></li>
            <li><strong>Postal address:</strong> <ToFill>registered office address</ToFill></li>
          </ul>
          <p>
            We will acknowledge your request and respond within the time set by the DPDP Act and the rules made under it. If you are not satisfied with our response,
            you can complain to the Data Protection Board of India once it is in operation.
          </p>
        </Prose>
      </LegalSection>
    </LegalLayout>
  );
}
