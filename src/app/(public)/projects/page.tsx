import Link from "next/link";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { MapPin } from "lucide-react";
import { db } from "@/db";
import { media, milestonesTable, projects, wards } from "@/lib/public-queries";
import { humanize } from "@/lib/constants";
import { formatDate, percent, truncate } from "@/lib/utils";
import { StatusPill, Progress } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Development projects" };

export default async function PublicProjectsPage({ searchParams }: { searchParams: Promise<{ ward?: string; status?: string }> }) {
  const params = await searchParams;
  const rows = await db
    .select({
      id: projects.id,
      title: projects.title,
      status: projects.status,
      category: projects.category,
      publicSummary: projects.publicSummary,
      description: projects.description,
      updatedAt: projects.updatedAt,
      wardName: wards.name,
      wardSlug: wards.slug,
      coverUrl: media.externalUrl,
      coverAlt: media.altText,
    })
    .from(projects)
    .innerJoin(wards, eq(wards.id, projects.wardId))
    .leftJoin(media, eq(media.id, projects.coverMediaId))
    .where(and(eq(projects.isPublic, true), sql`${projects.status} <> 'cancelled'`, params.ward ? eq(wards.slug, params.ward) : undefined, params.status ? sql`${projects.status} = ${params.status}` : undefined))
    .orderBy(desc(projects.updatedAt));

  const ids = rows.map((row) => row.id);
  const milestones = ids.length ? await db.select({ projectId: milestonesTable.projectId, status: milestonesTable.status }).from(milestonesTable).where(inArray(milestonesTable.projectId, ids)) : [];
  const wardRows = await db.select({ slug: wards.slug, name: wards.name }).from(wards).where(eq(wards.isPublic, true));

  return (
    <div className="wrap py-10">
      <p className="eyebrow">Public record</p>
      <h1 className="mt-2 font-display text-3xl text-forest-950">Development projects</h1>
      <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-ink-600">
        Approved project information released by the council. Progress reflects reviewed milestone evidence; a project is only marked
        complete after authorised verification.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href="/projects" className={params.ward || params.status ? "pill pill-neutral" : "pill pill-green"}>All wards</Link>
        {wardRows.map((ward) => (
          <Link key={ward.slug} href={`/projects?ward=${ward.slug}`} className={params.ward === ward.slug ? "pill pill-green" : "pill pill-neutral"}>{ward.name}</Link>
        ))}
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {rows.length === 0 && (
          <p className="rounded-lg border border-dashed border-ink-950/15 px-6 py-14 text-center text-sm text-ink-500 md:col-span-3">
            No published projects match this filter.
          </p>
        )}
        {rows.map((project) => {
          const projectMilestones = milestones.filter((milestone) => milestone.projectId === project.id);
          const approved = projectMilestones.filter((milestone) => ["approved", "completed"].includes(milestone.status)).length;
          return (
            <article key={project.id} className="card overflow-hidden">
              <Link href={`/projects/${project.id}`} className="block">
                <div className="relative aspect-[16/10] bg-sand-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={project.coverUrl ?? "/icon.svg"} alt={project.coverAlt ?? project.title} className="size-full object-cover" loading="lazy" />
                  <span className="absolute left-2.5 top-2.5"><StatusPill status={project.status} className="bg-white/95 shadow-sm" /></span>
                </div>
                <div className="p-4">
                  <p className="flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-[0.06em] text-forest-700">
                    <MapPin className="size-3" aria-hidden /> {project.wardName} · {humanize(project.category)}
                  </p>
                  <h2 className="mt-1.5 text-[14px] font-semibold leading-snug text-ink-950">{project.title}</h2>
                  <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-ink-500">{project.publicSummary ?? truncate(project.description, 120)}</p>
                  <div className="mt-3"><Progress value={percent(approved, projectMilestones.length)} /></div>
                  <p className="mt-2 text-[10.5px] text-ink-400">Last updated {formatDate(project.updatedAt)}</p>
                </div>
              </Link>
            </article>
          );
        })}
      </div>
    </div>
  );
}
