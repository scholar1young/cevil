import Link from "next/link";
import { ArrowRight, Building2, ClipboardList, FileText, GraduationCap, HeartPulse, MessageSquareWarning, Search, Trash2, Waves } from "lucide-react";
import { getBranding } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Public services" };

const SERVICES = [
  { icon: MessageSquareWarning, title: "Report a community problem", copy: "Damaged roads, broken boreholes, drainage, waste, school and health facility issues.", href: "/report-issue", action: "Submit a report" },
  { icon: Search, title: "Track a submitted report", copy: "See public progress updates using your reference number and private tracking key.", href: "/track-report", action: "Check progress" },
  { icon: ClipboardList, title: "Follow development projects", copy: "Published project information, approved progress and verified completion status.", href: "/projects", action: "Explore projects" },
  { icon: FileText, title: "Official announcements", copy: "Public notices, service interruptions, community updates and consultation invitations.", href: "/announcements", action: "Read announcements" },
  { icon: Building2, title: "Wards and communities", copy: "Published projects, facilities and activity information for each ward.", href: "/wards", action: "Find your ward" },
  { icon: GraduationCap, title: "Education services", copy: "Office information for primary education support and school facility enquiries.", href: "/contact", action: "Contact education desk" },
  { icon: HeartPulse, title: "Primary healthcare", copy: "Health centre enquiries and facility concerns routed to the health department.", href: "/contact", action: "Contact health desk" },
  { icon: Waves, title: "Water and sanitation", copy: "Community water point faults and sanitation concerns.", href: "/report-issue", action: "Report a water point" },
  { icon: Trash2, title: "Environmental health", copy: "Waste disposal issues, drainage maintenance and public health concerns.", href: "/report-issue", action: "Report an issue" },
];

export default async function ServicesPage() {
  const branding = await getBranding();
  return (
    <div className="wrap py-10">
      <p className="eyebrow">Service directory</p>
      <h1 className="mt-2 font-display text-3xl text-forest-950">Public services and information</h1>
      <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-ink-600">
        Common actions residents may need, with the correct route into the council. Information shown here is published by{" "}
        {branding.lgaName}. Service availability should be confirmed directly with the responsible office.
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SERVICES.map((service) => (
          <Link key={service.title} href={service.href} className="card group flex flex-col p-4 transition-colors hover:border-forest-700/35">
            <span className="grid size-8 place-items-center rounded-sm bg-forest-50 text-forest-800 ring-1 ring-forest-800/10">
              <service.icon className="size-4" aria-hidden />
            </span>
            <h2 className="mt-3 text-[13.5px] font-semibold text-ink-950">{service.title}</h2>
            <p className="mt-1 flex-1 text-[11.5px] leading-relaxed text-ink-500">{service.copy}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-[11.5px] font-semibold text-forest-800">
              {service.action} <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </span>
          </Link>
        ))}
      </div>
      <div className="card mt-5 grid gap-4 p-5 sm:grid-cols-3">
        <div><p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Public phone</p><p className="mt-1 text-[12.5px] text-ink-800">{branding.publicPhone}</p></div>
        <div><p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Public email</p><p className="mt-1 break-all text-[12.5px] text-ink-800">{branding.publicEmail}</p></div>
        <div><p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Office hours</p><p className="mt-1 text-[12.5px] text-ink-800">{branding.officeHours}</p></div>
      </div>
    </div>
  );
}
