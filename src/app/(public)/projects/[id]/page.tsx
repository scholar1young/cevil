import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { ArrowLeft, CheckCircle2, ClipboardCheck, HardHat, MapPin, ShieldCheck } from "lucide-react";
import { db } from "@/db";
import { galleryItems, media, projectMilestones, projectUpdates, projects, wards } from "@/db/schema";
import { BeforeAfter } from "@/components/public-forms";
import { StatusPill, Progress, Alert } from "@/components/ui";
import { humanize } from "@/lib/constants";
import { formatDate, percent, formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PublicProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) notFound();

  const rows = await db
    .select({ project: projects, wardName: wards.name, wardSlug: wards.slug, coverUrl: media.externalUrl, coverAlt: media.altText, verifiedAt: projects.verifiedAt })
    .from(projects)
    .innerJoin(wards, eq(wards.id, projects.wardId))
    .leftJoin(media, eq(media.id, projects.coverMediaId))
    .where(and(eq(projects.id, numericId), eq(projects.isPublic, true)))
    .limit(1);
  const record = rows[0];
  if (!record) notFound();
  const project = record.project;

  const [milestones, updates, approvedPhotos] = await Promise.all([
    db.select().from(projectMilestones).where(eq(projectMilestones.projectId, project.id)).orderBy(asc(projectMilestones.position)),
    db.select().from(projectUpdates).where(and(eq(projectUpdates.projectId, project.id), eq(projectUpdates.isPublic, true))).orderBy(desc(projectUpdates.occurredAt)),
    db.select({ id: galleryItems.id, title: galleryItems.title, imageUrl: galleryItems.imageUrl, externalUrl: media.externalUrl, caption: galleryItems.caption }).from(galleryItems).leftJoin(media, eq(media.id, galleryItems.mediaId)).where(and(eq(galleryItems.projectId, project.id), eq(galleryItems.isPublic, true))),
  ]);

  const approved = milestones.filter((milestone) => ["approved", "completed"].includes(milestone.status)).length;

  return (
    <div className="wrap py-8">
      <Link href="/projects" className="inline-flex items-center gap-1.5 text-[12px] font-medium text-forest-800 hover:underline">
        <ArrowLeft className="size-3.5" aria-hidden /> All development projects
      </Link>
      <header className="mt-4 grid gap-6 lg:grid-cols-[1.3fr_0.7fr] lg:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={project.status} />
            <span className="pill pill-neutral">{humanize(project.category)}</span>
            {project.verifiedAt && <span className="pill pill-green">Verified {formatDate(project.verifiedAt)}</span>}
          </div>
          <h1 className="mt-3 font-display text-3xl leading-tight text-forest-950">{project.title}</h1>
          <p className="mt-2 flex items-center gap-1.5 text-[12px] text-ink-500">
            <MapPin className="size-3.5 text-forest-700" aria-hidden /> {record.wardName} Ward · {project.location ?? "Location published on request"}
          </p>
          <p className="mt-4 max-w-2xl text-[13.5px] leading-relaxed text-ink-700">{project.publicSummary ?? "The council has not published a summary for this project."}</p>
          <Alert tone="info" icon={<ShieldCheck className="size-3.5" />} title="Public record">
            This page shows approved information only. Internal comments, private documents and unapproved submissions are not published.
          </Alert>
        </div>
        <figure className="card overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={record.coverUrl ?? "/icon.svg"} alt={record.coverAlt ?? project.title} className="aspect-[4/3] w-full object-cover" />
          <figcaption className="px-3 py-2 text-[10.5px] leading-relaxed text-ink-500">
            {record.coverAlt ?? "Approved project photograph"} · Published by the council.
          </figcaption>
        </figure>
      </header>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="space-y-5">
          <section className="card">
            <div className="border-b border-ink-950/8 px-4 py-3">
              <h2 className="text-sm font-semibold text-ink-950">Milestones and approved progress</h2>
              <p className="mt-0.5 text-[11px] text-ink-500">Approved milestones are verified against submitted site evidence.</p>
            </div>
            <div className="px-4 py-3"><Progress value={percent(approved, milestones.length)} label={`${approved} of ${milestones.length} milestones approved`} /></div>
            <ol className="divide-y divide-ink-950/8">
              {milestones.map((milestone) => (
                <li key={milestone.id} className="flex items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-medium text-ink-900">{milestone.title}</p>
                    <p className="mt-0.5 text-[11px] text-ink-500">
                      {milestone.plannedEnd ? `Planned completion ${formatDate(milestone.plannedEnd)}` : "Schedule to be confirmed"}
                      {milestone.reviewedAt ? ` · Reviewed ${formatDate(milestone.reviewedAt)}` : ""}
                    </p>
                  </div>
                  <StatusPill status={milestone.status} />
                </li>
              ))}
              {milestones.length === 0 && <li className="px-4 py-3 text-xs text-ink-500">No milestones have been published.</li>}
            </ol>
          </section>

          <section className="card">
            <div className="border-b border-ink-950/8 px-4 py-3">
              <h2 className="text-sm font-semibold text-ink-950">Chronological progress updates</h2>
            </div>
            <ol className="relative space-y-4 px-4 py-4 before:absolute before:left-[26px] before:top-6 before:bottom-6 before:w-px before:bg-forest-700/15">
              {updates.length === 0 && <li className="text-xs text-ink-500">No approved updates have been published yet.</li>}
              {updates.map((update) => (
                <li key={update.id} className="relative flex gap-3">
                  <span className="relative z-10 mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-forest-700/30 bg-white">
                    {update.kind === "completion" ? <CheckCircle2 className="size-3 text-forest-700" aria-hidden /> : update.kind === "inspection" ? <ClipboardCheck className="size-3 text-forest-700" aria-hidden /> : <HardHat className="size-3 text-forest-700" aria-hidden />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-medium text-ink-900">{update.title}</p>
                    {update.body && <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-600">{update.body}</p>}
                    <p className="mt-0.5 text-[10.5px] text-ink-400">{formatDateTime(update.occurredAt)} · {humanize(update.kind)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {approvedPhotos.length >= 2 && (
            <section className="card p-4">
              <h2 className="text-sm font-semibold text-ink-950">Before and after</h2>
              <p className="mt-0.5 mb-3 text-[11px] text-ink-500">Approved photographs from different stages of the work.</p>
              <BeforeAfter before={approvedPhotos[approvedPhotos.length - 1].externalUrl ?? "/icon.svg"} after={approvedPhotos[0].externalUrl ?? "/icon.svg"} beforeLabel="Earlier stage" afterLabel="More recent" />
              <p className="mt-2 text-[10.5px] leading-relaxed text-ink-400">Photographs are approved records. Upload times and any supplied capture times are stored, but authenticity is not guaranteed by the platform.</p>
            </section>
          )}
        </div>

        <aside className="space-y-3">
          <section className="card p-4">
            <h2 className="text-[12.5px] font-semibold text-ink-950">Project facts</h2>
            <dl className="mt-3 space-y-2.5 text-[11.5px]">
              <div><dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Reference</dt><dd className="font-mono text-[11px] text-ink-800">{project.ref}</dd></div>
              <div><dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Ward</dt><dd className="text-ink-800"><Link href={`/wards/${record.wardSlug}`} className="text-forest-800 underline underline-offset-2">{record.wardName}</Link></dd></div>
              <div><dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Responsible department</dt><dd className="text-ink-800">{project.department ?? "Not published"}</dd></div>
              {project.budgetIsPublic && project.budget !== null && (
  <div>
    <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">
      Published project budget
    </dt>
    <dd className="text-ink-800">
      ₦{Number(project.budget).toLocaleString("en-NG", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}
    </dd>
  </div>
)}
              <div><dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Planned timeline</dt><dd className="text-ink-800">{formatDate(project.startDate)} → {formatDate(project.plannedEndDate)}</dd></div>
              <div><dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Completion status</dt><dd className="text-ink-800">{project.status === "completed" ? `Verified ${formatDate(project.verifiedAt)}` : "Not yet verified complete"}</dd></div>
            </dl>
          </section>
          <section className="card p-4">
            <h2 className="text-[12.5px] font-semibold text-ink-950">Something wrong in this community?</h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-ink-600">Report a problem and the service desk will route it to the responsible ward team with a tracked reference.</p>
            <Link href="/report-issue" className="btn btn-primary btn-sm mt-3">Report a community problem</Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
