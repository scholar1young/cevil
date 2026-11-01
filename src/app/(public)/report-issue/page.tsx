import { eq } from "drizzle-orm";
import { CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { db } from "@/db";
import { wards } from "@/db/schema";
import { ComplaintForm } from "@/components/public-forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Report a community problem" };

export default async function ReportIssuePage() {
  const wardList = await db.select({ id: wards.id, name: wards.name }).from(wards).where(eq(wards.isPublic, true)).orderBy(wards.name);
  return (
    <div className="wrap py-10">
      <div className="max-w-2xl">
        <p className="eyebrow">Community feedback</p>
        <h1 className="mt-2 font-display text-3xl text-forest-950">Report a community problem</h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-ink-600">
          Tell the council about a damaged road, a broken water point, a drainage problem, a public facility or any other
          service issue in your community. You do not need an account, and you do not need to give personal details.
        </p>
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-[1.6fr_0.9fr]">
        <ComplaintForm wards={wardList} />
        <aside className="space-y-3">
          <div className="card p-4">
            <h2 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-950">
              <CheckCircle2 className="size-4 text-forest-700" aria-hidden /> What happens next
            </h2>
            <ol className="mt-2 space-y-2 text-[11.5px] leading-relaxed text-ink-600">
              <li><span className="font-semibold text-ink-800">1.</span> The service desk reviews your report and assigns it to the relevant ward team.</li>
              <li><span className="font-semibold text-ink-800">2.</span> A responsible officer records the action being taken.</li>
              <li><span className="font-semibold text-ink-800">3.</span> Public progress updates appear when you check your reference.</li>
              <li><span className="font-semibold text-ink-800">4.</span> When resolved, the action taken is recorded against the report.</li>
            </ol>
          </div>
          <div className="card p-4">
            <h2 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-950">
              <Clock className="size-4 text-forest-700" aria-hidden /> Response expectations
            </h2>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-600">
              Reports receive an initial review target of five working days. Urgent safety issues are escalated to the ward manager
              and the Chairman&apos;s office. These are service targets, not guarantees.
            </p>
          </div>
          <div className="card p-4">
            <h2 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-950">
              <ShieldCheck className="size-4 text-forest-700" aria-hidden /> Your privacy
            </h2>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-600">
              Contact details are optional and are visible only to authorised officers. Reports are never published with personal
              information attached. Do not submit sensitive personal data about yourself or anyone else.
            </p>
          </div>
          <div className="rounded-md border border-amber-soft/30 bg-amber-tint/70 p-3.5">
            <p className="text-[11px] font-semibold text-[#6d440c]">For emergencies</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#6d440c]">
              This portal is not an emergency service. Contact the relevant emergency service directly for danger to life or property.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
