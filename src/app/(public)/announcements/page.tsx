import Link from "next/link";
import { and, desc, eq, lte } from "drizzle-orm";
import { db } from "@/db";
import { announcements } from "@/db/schema";
import { formatDate } from "@/lib/utils";
import { humanize } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const metadata = { title: "Official announcements" };

export default async function AnnouncementsPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const params = await searchParams;
  const rows = await db
    .select()
    .from(announcements)
    .where(and(eq(announcements.status, "published"), lte(announcements.publishAt, new Date()), params.category ? eq(announcements.category, params.category) : undefined))
    .orderBy(desc(announcements.publishAt));
  const categories = Array.from(new Set(rows.map((row) => row.category)));
  return (
    <div className="wrap py-10">
      <p className="eyebrow">Communications</p>
      <h1 className="mt-2 font-display text-3xl text-forest-950">Official announcements</h1>
      <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-ink-600">
        Public notices, service interruptions and community updates approved for release by the council.
      </p>
      {categories.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/announcements" className={!params.category ? "pill pill-green" : "pill pill-neutral"}>All categories</Link>
          {categories.map((category) => (
            <Link key={category} href={`/announcements?category=${category}`} className={params.category === category ? "pill pill-green" : "pill pill-neutral"}>{humanize(category)}</Link>
          ))}
        </div>
      )}
      <div className="mt-6 divide-y divide-ink-950/8 overflow-hidden rounded-lg border border-ink-950/10 bg-white">
        {rows.length === 0 && <p className="px-5 py-14 text-center text-sm text-ink-500">No announcements have been published yet.</p>}
        {rows.map((item) => (
          <article key={item.id} className="group p-5 transition-colors hover:bg-sand-50">
            <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-ink-500">
              <span className="pill pill-neutral">{humanize(item.category)}</span>
              <time dateTime={item.publishAt?.toISOString()}>{formatDate(item.publishAt)}</time>
              {item.featured && <span className="pill pill-amber">Featured</span>}
            </div>
            <h2 className="mt-2 font-display text-xl leading-snug text-forest-950">
              <Link href={`/announcements/${item.slug}`} className="hover:underline underline-offset-4">{item.title}</Link>
            </h2>
            <p className="mt-1.5 max-w-3xl text-[12.5px] leading-relaxed text-ink-600">{item.excerpt}</p>
            <Link href={`/announcements/${item.slug}`} className="mt-2 inline-block text-[11.5px] font-semibold text-forest-800 underline-offset-4 hover:underline">Read more</Link>
          </article>
        ))}
      </div>
    </div>
  );
}
