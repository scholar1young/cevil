import Link from "next/link";
import { ArrowRight, ShieldCheck, Users } from "lucide-react";
import { getBranding, getPublicPriorities } from "@/lib/settings";
import { db } from "@/db";
import { wards } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const metadata = { title: "About the administration" };

export default async function AboutPage() {
  const [branding, priorities, wardCount] = await Promise.all([
    getBranding(),
    getPublicPriorities(),
    db.select({ id: wards.id }).from(wards).where(eq(wards.isPublic, true)),
  ]);
  return (
    <div className="wrap py-10">
      <p className="eyebrow">The institution</p>
      <h1 className="mt-2 font-display text-3xl text-forest-950">{branding.lgaName}</h1>
      <p className="mt-2 text-[12px] text-ink-500">{branding.stateName} · {branding.officeHours}</p>
      <div className="mt-7 grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="font-display text-xl text-forest-950">About the Local Government</h2>
            <div className="prose-cevil mt-2">
              <p>
                This portal is the public information channel for {branding.lgaName}. It publishes approved development project records,
                official notices and public events, and it provides a tracked route for residents to report community problems.
              </p>
              <p>
                Institutional details, ward information and published content are configured by authorised officers inside the Cevil
                command centre. Where verified data is not yet available, the administration shows a placeholder rather than an
                estimate.
              </p>
            </div>
            <dl className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-md border border-ink-950/10 bg-sand-50 px-3 py-2.5"><dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Public wards</dt><dd className="mt-1 text-xl font-semibold text-forest-900" data-numeric>{wardCount.length}</dd></div>
              <div className="rounded-md border border-ink-950/10 bg-sand-50 px-3 py-2.5"><dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Council office</dt><dd className="mt-1 text-[11.5px] text-ink-700">{branding.officeAddress}</dd></div>
              <div className="rounded-md border border-ink-950/10 bg-sand-50 px-3 py-2.5"><dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Contact</dt><dd className="mt-1 break-all text-[11.5px] text-ink-700">{branding.publicEmail}</dd></div>
            </dl>
          </section>

          <section className="card p-5">
            <div className="flex items-start gap-4">
              <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-md border border-forest-800/20 bg-forest-900 text-2xl font-semibold text-forest-100">
                {branding.chairmanPortraitUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={branding.chairmanPortraitUrl} alt="" className="size-full object-cover" />
                ) : (
                  "AB"
                )}
              </div>
              <div>
                <p className="eyebrow">Office of the Chairman</p>
                <h2 className="mt-1 font-display text-xl text-forest-950">{branding.chairmanName}</h2>
                <p className="text-[12px] text-ink-500">{branding.chairmanTitle}</p>
              </div>
            </div>
            <div className="prose-cevil mt-4">
              <p>{branding.chairmanBio}</p>
              <blockquote className="border-l-2 border-forest-700/40 pl-3 text-[13px] italic text-ink-700">{branding.chairmanMessage}</blockquote>
            </div>
            <p className="mt-3 rounded-md bg-amber-tint/60 px-3 py-2 text-[10.5px] leading-relaxed text-[#6d440c]">
              Demonstration profile. The name, portrait and biography must be replaced with verified information before any public launch.
            </p>
          </section>

          <section className="card p-5">
            <h2 className="font-display text-xl text-forest-950">Approved public priorities</h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {priorities.map((priority) => (
                <li key={priority.id} className="rounded-md border border-ink-950/10 bg-white px-3 py-2.5">
                  <p className="text-[12.5px] font-semibold text-ink-900">{priority.title}</p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-600">{priority.description}</p>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[10.5px] text-ink-400">Priorities are focus areas. They are not claims of completed work.</p>
          </section>
        </div>

        <aside className="space-y-3">
          <section className="card p-4">
            <h2 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-950"><ShieldCheck className="size-4 text-forest-700" aria-hidden /> Two connected experiences</h2>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-600">
              This public portal and the private command centre share approved data only. Internal reports, personnel records, private
              correspondence and citizen contact details are never published.
            </p>
          </section>
          <section className="card p-4">
            <h2 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-950"><Users className="size-4 text-forest-700" aria-hidden /> Working with communities</h2>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-600">
              Ward managers, field officers and contractors use Cevil to record progress and evidence. Residents can follow the approved
              result on this portal.
            </p>
            <Link href="/projects" className="btn btn-secondary btn-sm mt-3 w-full">See published projects <ArrowRight className="size-3.5" aria-hidden /></Link>
          </section>
          <section className="card p-4">
            <h2 className="text-[12.5px] font-semibold text-ink-950">Official documents</h2>
            <ul className="mt-2 space-y-1.5 text-[11.5px] text-forest-800">
              <li><Link href="/privacy" className="underline underline-offset-2">Privacy and data protection notice</Link></li>
              <li><Link href="/privacy" className="underline underline-offset-2">Accessibility statement</Link></li>
              <li><Link href="/announcements" className="underline underline-offset-2">Official announcements archive</Link></li>
              <li><Link href="/contact" className="underline underline-offset-2">Contact the council</Link></li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
