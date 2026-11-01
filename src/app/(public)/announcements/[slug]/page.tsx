import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, lte, ne } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { announcements } from "@/db/schema";
import { formatDate } from "@/lib/utils";
import { humanize } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function AnnouncementPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const rows = await db.select().from(announcements).where(and(eq(announcements.slug, slug), eq(announcements.status, "published"), lte(announcements.publishAt, new Date()))).limit(1);
  const item = rows[0];
  if (!item) notFound();
  const related = await db.select({ slug: announcements.slug, title: announcements.title, publishAt: announcements.publishAt }).from(announcements).where(and(eq(announcements.status, "published"), ne(announcements.id, item.id))).orderBy(desc(announcements.publishAt)).limit(3);

  return (
    <div className="wrap max-w-3xl py-8">
      <Link href="/announcements" className="inline-flex items-center gap-1.5 text-[12px] font-medium text-forest-800 hover:underline">
        <ArrowLeft className="size-3.5" aria-hidden /> All announcements
      </Link>
      <article className="mt-4">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-500">
          <span className="pill pill-neutral">{humanize(item.category)}</span>
          <time dateTime={item.publishAt?.toISOString()}>{formatDate(item.publishAt)}</time>
          <span aria-hidden>·</span>
          <span>Office of the Chairman</span>
        </div>
        <h1 className="mt-3 font-display text-[2rem] leading-tight text-forest-950">{item.title}</h1>
        {item.excerpt && <p className="mt-3 border-l-2 border-forest-700/30 pl-3 text-[13.5px] leading-relaxed text-ink-600">{item.excerpt}</p>}
        <div className="prose-cevil mt-5">
          {item.body.split("\n").filter(Boolean).map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
        <div className="mt-6 rounded-md border border-ink-950/10 bg-sand-100/60 px-4 py-3 text-[11px] leading-relaxed text-ink-600">
          <p className="font-semibold text-ink-800">Official record</p>
          <p className="mt-1">Approved for publication by the Public Information Office. For questions about this notice, contact the council through the <Link href="/contact" className="text-forest-800 underline underline-offset-2">public contact channels</Link>.</p>
        </div>
      </article>
      {related.length > 0 && (
        <section className="mt-8">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">More announcements</h2>
          <ul className="mt-2 divide-y divide-ink-950/8 rounded-lg border border-ink-950/10 bg-white">
            {related.map((row) => (
              <li key={row.slug}>
                <Link href={`/announcements/${row.slug}`} className="flex items-center justify-between gap-3 px-4 py-3 text-[12.5px] text-ink-800 hover:bg-sand-50">
                  <span className="font-medium">{row.title}</span>
                  <span className="shrink-0 text-[10.5px] text-ink-500">{formatDate(row.publishAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
