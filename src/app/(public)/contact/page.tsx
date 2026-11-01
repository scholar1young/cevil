import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { getBranding } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Contact the council" };

const DESKS = [
  { name: "Citizen service desk", remit: "Community reports, follow-up on an existing report, service requests.", channel: "Use the report or track service for the fastest routing." },
  { name: "Works & Infrastructure", remit: "Roads, drainage, public buildings and project inspections.", channel: "Routed automatically from community reports." },
  { name: "Water & Sanitation", remit: "Community water points, sanitation facilities and hygiene promotion.", channel: "Routed automatically from community reports." },
  { name: "Environmental Health", remit: "Waste collection points, drainage maintenance and public health concerns.", channel: "Routed automatically from community reports." },
  { name: "Communications", remit: "Public information, announcements, media and publication approvals.", channel: "Official enquiries only." },
  { name: "Office of the Chairman", remit: "Executive correspondence, escalations and official visits.", channel: "Through the Chief of Staff." },
];

export default async function ContactPage() {
  const branding = await getBranding();
  return (
    <div className="wrap py-10">
      <p className="eyebrow">Office information</p>
      <h1 className="mt-2 font-display text-3xl text-forest-950">Contact the council</h1>
      <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-ink-600">
  Contact the council using the office details published below. For assistance with a council service, please provide enough information for the relevant department to respond.
</p>
      <div className="mt-6 grid gap-5 lg:grid-cols-[0.9fr_1.4fr]">
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-ink-950">{branding.lgaName}</h2>
          <p className="mt-1 text-[11.5px] text-ink-500">{branding.stateName}</p>
          <dl className="mt-4 space-y-3 text-[12.5px]">
            <div className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-forest-700" aria-hidden /><div><dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Council secretariat</dt><dd className="text-ink-800">{branding.officeAddress}</dd></div></div>
            <div className="flex gap-2"><Phone className="mt-0.5 size-4 shrink-0 text-forest-700" aria-hidden /><div><dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Public phone</dt><dd className="text-ink-800">{branding.publicPhone}</dd></div></div>
            <div className="flex gap-2"><Mail className="mt-0.5 size-4 shrink-0 text-forest-700" aria-hidden /><div><dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Public email</dt><dd className="break-all text-ink-800">{branding.publicEmail}</dd></div></div>
            <div className="flex gap-2"><Clock className="mt-0.5 size-4 shrink-0 text-forest-700" aria-hidden /><div><dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Office hours</dt><dd className="text-ink-800">{branding.officeHours}</dd></div></div>
          </dl>
          <div className="mt-4 rounded-md bg-sand-100/80 px-3 py-2 text-[11px] leading-relaxed text-ink-600">
            For community problems, use the <a className="font-medium text-forest-800 underline underline-offset-2" href="/report-issue">report service</a> so the issue is logged, routed and tracked.
          </div>
        </div>
        <div className="card overflow-hidden">
          <div className="border-b border-ink-950/8 px-4 py-3">
            <h2 className="text-sm font-semibold text-ink-950">Who to contact</h2>
            <p className="mt-0.5 text-[11px] text-ink-500">Responsibility mapping for common enquiries.</p>
          </div>
          <ul className="divide-y divide-ink-950/8">
            {DESKS.map((desk) => (
              <li key={desk.name} className="px-4 py-3">
                <p className="text-[12.5px] font-semibold text-ink-900">{desk.name}</p>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-600">{desk.remit}</p>
                <p className="mt-1 text-[11px] text-forest-800">{desk.channel}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
