import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ArrowRight, ClipboardList } from "lucide-react";
import { db } from "@/db";
import { surveys } from "@/db/schema";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Community consultations" };

export default async function SurveysPage() {
  const rows = await db.select().from(surveys).where(eq(surveys.status, "published")).orderBy(desc(surveys.createdAt));
  return (
    <div className="wrap max-w-3xl py-10">
      <p className="eyebrow">Civic feedback</p>
      <h1 className="mt-2 font-display text-3xl text-forest-950">Community consultations</h1>
      <p className="mt-2 text-[13.5px] leading-relaxed text-ink-600">
        Voluntary consultations on community priorities and service delivery. Responses are anonymous and reported only in summary form.
        They are not treated as representative of the whole LGA population.
      </p>
      <div className="mt-6 space-y-3">
        {rows.length === 0 && <p className="rounded-lg border border-dashed border-ink-950/15 px-5 py-12 text-center text-sm text-ink-500">No consultations are currently open.</p>}
        {rows.map((survey) => (
          <article key={survey.id} className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="pill pill-green">Open consultation</span>
                <h2 className="mt-2 font-display text-xl text-forest-950">{survey.title}</h2>
                <p className="mt-1 text-[12.5px] leading-relaxed text-ink-600">{survey.description}</p>
                {survey.purpose && <p className="mt-2 rounded-md bg-sand-100/70 px-2.5 py-2 text-[11px] leading-relaxed text-ink-600">{survey.purpose}</p>}
                <p className="mt-2 text-[10.5px] text-ink-400">{survey.closesAt ? `Closes ${formatDate(survey.closesAt)}` : "Closing date not set"} · Anonymous responses</p>
              </div>
              <ClipboardList className="size-5 shrink-0 text-forest-700" aria-hidden />
            </div>
            <Link href={`/surveys/${survey.slug}`} className="btn btn-primary btn-sm mt-3">Take part <ArrowRight className="size-3.5" aria-hidden /></Link>
          </article>
        ))}
      </div>
      <p className="mt-5 text-[10.5px] leading-relaxed text-ink-400">Cevil is a civic feedback tool. It is not used for political persuasion or voter profiling.</p>
    </div>
  );
}
