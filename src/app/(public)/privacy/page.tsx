import Link from "next/link";
import { getBranding } from "@/lib/settings";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Privacy, data protection and accessibility" };

export default async function PrivacyPage() {
  const branding = await getBranding();
  return (
    <div className="wrap max-w-3xl py-10">
      <p className="eyebrow">Transparency</p>
      <h1 className="mt-2 font-display text-3xl text-forest-950">Privacy, data protection and accessibility</h1>
      <p className="mt-2 text-[12px] text-ink-500">Last reviewed {formatDate(new Date())} · {branding.lgaName}</p>
      <div className="prose-cevil mt-6">
        <h2>What this portal collects</h2>
        <p>
          General browsing does not require an account. When you submit a community report, the council stores the problem type,
          ward, location description, your description, the date of submission and any contact detail you choose to provide. Contact
          details are optional.
        </p>
        <h2>Why it is collected</h2>
        <p>
          Reports are collected to route community problems to the responsible ward team, record the action taken and let you follow
          progress. Voluntary consultation responses are collected to inform planning and are reported only in summary form.
        </p>
        <h2>What is published</h2>
        <p>
          Published information is limited to approved project records, official announcements, approved activity photographs and
          public events. Internal reports, staff records, correspondence, internal notes, personal contact details and unapproved
          media are never published. Public progress updates on reports never include personal information.
        </p>
        <h2>How reports are protected</h2>
        <p>
          Each report is issued an unguessable tracking key in addition to a reference number. Both are needed to view progress.
          Staff access is limited by role and by assigned ward. Access to sensitive records and publication decisions is recorded in
          an audit trail.
        </p>
        <h2>Field evidence</h2>
        <p>
          Field photographs and documents are stored privately and shared only with officers who have a legitimate operational need.
          Media is not made public until it is approved. Cevil records when an image was uploaded and any capture time supplied by the
          device; it does not claim that an image is authentic or unaltered.
        </p>
        <h2>Retention</h2>
        <p>
  Operational records are retained in accordance with the council&apos;s approved records-retention policy and applicable legal obligations.
</p>
        <h2>Accessibility</h2>
        <p>
          This portal aims to meet WCAG 2.2 AA where practical: keyboard navigation, visible focus states, labelled form controls,
          status messages announced to assistive technology, sufficient colour contrast and no reliance on colour alone. Maps have an
          equivalent list view. If you encounter an accessibility barrier, please{" "}
          <Link href="/contact">contact the council</Link> so it can be corrected.
        </p>
        <h2>Contact</h2>
        <p>
          Data protection enquiries: {branding.publicEmail} · {branding.publicPhone}. Office hours: {branding.officeHours}.
        </p>
      </div>
    </div>
  );
}
