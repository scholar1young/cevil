import Link from "next/link";
import { and, eq, sql } from "drizzle-orm";
import { MapPin } from "lucide-react";
import { db } from "@/db";
import { projects, wards } from "@/db/schema";

export const dynamic = "force-dynamic";
export const metadata = { title: "Wards and communities" };

export default async function PublicWardsPage() {
  const rows = await db
    .select({
      id: wards.id,
      name: wards.name,
      slug: wards.slug,
      code: wards.code,
      description: wards.description,
      publishedProjects: sql<number>`count(${projects.id})::int`,
    })
    .from(wards)
    .leftJoin(projects, and(eq(projects.wardId, wards.id), eq(projects.isPublic, true)))
    .where(eq(wards.isPublic, true))
    .groupBy(wards.id, wards.name, wards.slug, wards.code, wards.description)
    .orderBy(wards.name);

  return (
    <div className="wrap py-10">
      <p className="eyebrow">Local government area</p>
      <h1 className="mt-2 font-display text-3xl text-forest-950">Wards and communities</h1>
      <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-ink-600">
        Published information by ward. Ward descriptions are configured by the administration and can be replaced with verified data
        imported from official records.
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((ward) => (
          <Link key={ward.id} href={`/wards/${ward.slug}`} className="card group p-4 transition-colors hover:border-forest-700/35">
            <div className="flex items-center justify-between gap-2">
              <span className="grid size-8 place-items-center rounded-sm bg-forest-50 text-forest-800 ring-1 ring-forest-800/10"><MapPin className="size-4" aria-hidden /></span>
              {ward.code && <span className="font-mono text-[10px] text-ink-400">{ward.code}</span>}
            </div>
            <h2 className="mt-3 text-[14px] font-semibold text-forest-950 group-hover:underline underline-offset-4">{ward.name}</h2>
            <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-ink-500">{ward.description ?? "Description not yet published."}</p>
            <p className="mt-2.5 text-[11px] font-medium text-forest-800">{ward.publishedProjects} published project{ward.publishedProjects === 1 ? "" : "s"}</p>
          </Link>
        ))}
      </div>
      {rows.length === 0 && <p className="mt-6 rounded-lg border border-dashed border-ink-950/15 px-5 py-12 text-center text-sm text-ink-500">No public wards have been configured yet.</p>}
      <p className="mt-5 text-[10.5px] leading-relaxed text-ink-400">
        Boundaries and population figures are deliberately not displayed unless verified data has been imported. Approximate coordinates
        are used only for internal operational mapping.
      </p>
    </div>
  );
}
