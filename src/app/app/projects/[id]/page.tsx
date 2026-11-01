import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { ArrowLeft, CalendarClock, CheckCircle2, MapPin } from "lucide-react";
import { db } from "@/db";
import { fieldReports, media, projectInspections, projectIssues, projectMilestones, projectUpdates, projects, users, wards } from "@/db/schema";
import { can, guardPage } from "@/lib/auth";
import { canAccessProject } from "@/lib/scope";
import { humanize } from "@/lib/constants";
import { formatDate, formatDateTime, percent } from "@/lib/utils";
import { mediaUrl } from "@/lib/media";
import { Alert, EmptyState, InfoPair, PageHeader, Progress, SectionHeader, StatusPill } from "@/components/ui";
import { MilestoneForm, MilestoneReviewForm, ProjectStatusForm, ProjectUpdateForm, SubmitMilestoneForm, IssueUpdateForm } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function AppProjectDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await guardPage("projects.view");
  const { id } = await params;
  const projectId = Number(id);
  if (!Number.isFinite(projectId) || !(await canAccessProject(user, projectId))) notFound();

  const rows = await db
    .select({ project: projects, wardName: wards.name, manager: users.name })
    .from(projects)
    .innerJoin(wards, eq(wards.id, projects.wardId))
    .leftJoin(users, eq(users.id, projects.managerId))
    .where(eq(projects.id, projectId))
    .limit(1);
  const record = rows[0];
  if (!record) notFound();
  const project = record.project;

  const [milestones, updates, inspections, issues, photos, reports, staff] = await Promise.all([
    db.select().from(projectMilestones).where(eq(projectMilestones.projectId, projectId)).orderBy(asc(projectMilestones.position)),
    db.select({ update: projectUpdates, author: users.name }).from(projectUpdates).leftJoin(users, eq(users.id, projectUpdates.authorId)).where(eq(projectUpdates.projectId, projectId)).orderBy(desc(projectUpdates.occurredAt)),
    db.select({ inspection: projectInspections, inspector: users.name }).from(projectInspections).leftJoin(users, eq(users.id, projectInspections.inspectorId)).where(eq(projectInspections.projectId, projectId)).orderBy(desc(projectInspections.visitedAt)),
    db.select().from(projectIssues).where(eq(projectIssues.projectId, projectId)).orderBy(desc(projectIssues.createdAt)),
    db.select({ id: media.id, caption: media.caption, mimeType: media.mimeType }).from(media).where(and(eq(media.ownerType, "project"), eq(media.ownerId, projectId))),
    db.select({ id: fieldReports.id, ref: fieldReports.ref, title: fieldReports.title, status: fieldReports.status, createdAt: fieldReports.createdAt }).from(fieldReports).where(eq(fieldReports.projectId, projectId)).orderBy(desc(fieldReports.createdAt)).limit(6),
    db.select({ id: users.id, name: users.name }).from(users).orderBy(users.name),
  ]);

  const approved = milestones.filter((milestone) => ["approved", "completed"].includes(milestone.status)).length;
  const isPublic = project.isPublic;

  return (
    <div className="mx-auto max-w-[1400px]">
      <Link href="/app/projects" className="mb-3 inline-flex items-center gap-1.5 text-[11.5px] font-medium text-forest-800 hover:underline">
        <ArrowLeft className="size-3.5" aria-hidden /> All projects
      </Link>
      <PageHeader
        eyebrow={`${project.ref} · ${record.wardName} Ward`}
        title={project.title}
        description={project.description}
        breadcrumb={[{ label: "Projects", href: "/app/projects" }, { label: project.ref }]}
        actions={<StatusPill status={project.status} className="text-[11px]" />}
      />

      {!isPublic && (
        <div className="mb-4"><Alert tone="warning" title="Internal record">This project is not visible on the public portal. Only the Chairman can publish project information.</Alert></div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.6fr]">
        <div className="space-y-4">
          <section className="card">
            <SectionHeader title="Milestones" description="Evidence is reviewed before a milestone is approved. Project completion requires separate verification." action={<span className="pill pill-neutral">{approved}/{milestones.length} approved</span>} />
            <div className="px-3.5 pt-3"><Progress value={percent(approved, milestones.length)} label={`${approved} of ${milestones.length} milestones approved`} /></div>
            <ol className="mt-3 divide-y divide-ink-950/8">
              {milestones.map((milestone) => (
                <li key={milestone.id} className="px-3.5 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold text-ink-900">{milestone.position}. {milestone.title}</p>
                      <p className="mt-0.5 text-[11px] text-ink-500">{milestone.description ?? "No description"}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-ink-400">
                        <span className="flex items-center gap-1"><CalendarClock className="size-3" aria-hidden /> {formatDate(milestone.plannedStart)} → {formatDate(milestone.plannedEnd)}</span>
                        {milestone.responsibleParty && <span>{milestone.responsibleParty}</span>}
                        {milestone.submittedAt && <span>Submitted {formatDate(milestone.submittedAt)}</span>}
                      </p>
                      {milestone.evidenceRequirement && <p className="mt-1 rounded-sm bg-sand-100/70 px-2 py-1 text-[10.5px] text-ink-600">Evidence required: {milestone.evidenceRequirement}</p>}
                      {milestone.reviewComment && (
                        <p className="mt-1 rounded-sm border border-forest-700/20 bg-forest-50 px-2 py-1 text-[10.5px] text-forest-900">Review: {milestone.reviewComment}</p>
                      )}
                    </div>
                    <StatusPill status={milestone.status} />
                  </div>
                  {can(user, "milestones.review") && ["awaiting_inspection", "in_progress", "delayed", "blocked"].includes(milestone.status) && <MilestoneReviewForm milestoneId={milestone.id} />}
                  {can(user, "reports.create") && ["planned", "in_progress", "delayed"].includes(milestone.status) && <SubmitMilestoneForm milestoneId={milestone.id} />}
                </li>
              ))}
              {milestones.length === 0 && <li className="p-4"><EmptyState compact title="No milestones yet" description="Add milestones so evidence can be submitted and reviewed against a schedule." /></li>}
            </ol>
            {can(user, "projects.edit") && (
              <div className="border-t border-ink-950/8 p-3.5">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">Add milestone</p>
                <MilestoneForm projectId={project.id} />
              </div>
            )}
          </section>

          <section className="card">
            <SectionHeader title="Project timeline" description="Chronological record, including obstacles and corrective actions." />
            <ol className="divide-y divide-ink-950/8">
              {updates.map(({ update, author }) => (
                <li key={update.id} className="flex gap-3 px-3.5 py-3">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-forest-700/25 bg-forest-50 text-forest-800">
                    {update.kind === "completion" ? <CheckCircle2 className="size-3" aria-hidden /> : <span className="size-1.5 rounded-full bg-forest-600" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[12.5px] font-medium text-ink-900">{update.title}</p>
                      <span className="pill pill-neutral">{humanize(update.kind)}</span>
                      {update.isPublic && <span className="pill pill-green">Public</span>}
                    </div>
                    {update.body && <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-600">{update.body}</p>}
                    <p className="mt-0.5 text-[10.5px] text-ink-400">{formatDateTime(update.occurredAt)} · {author ?? "System"}</p>
                  </div>
                </li>
              ))}
              {updates.length === 0 && <li className="p-4"><EmptyState compact title="No timeline entries" /></li>}
            </ol>
            {can(user, "projects.edit") && <div className="border-t border-ink-950/8 p-3.5"><ProjectUpdateForm projectId={project.id} /></div>}
          </section>

          <section className="card">
            <SectionHeader title="Inspections" description="Recorded site visits with checklists and outcomes." />
            <ul className="divide-y divide-ink-950/8">
              {inspections.map(({ inspection, inspector }) => (
                <li key={inspection.id} className="px-3.5 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12.5px] font-medium text-ink-900">{formatDate(inspection.visitedAt)} · {inspector ?? "Inspector"}</p>
                    <StatusPill status={inspection.outcome} />
                  </div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-ink-600">{inspection.findings}</p>
                  {inspection.checklist && inspection.checklist.length > 0 && (
                    <ul className="mt-1.5 space-y-0.5">
                      {inspection.checklist.map((item, index) => (
                        <li key={index} className={`text-[10.5px] ${item.passed ? "text-forest-800" : "text-danger"}`}>{item.passed ? "✓" : "✕"} {item.item}{item.note ? ` — ${item.note}` : ""}</li>
                      ))}
                    </ul>
                  )}
                  {inspection.followUpAt && <p className="mt-1 text-[10.5px] text-ink-400">Follow-up scheduled {formatDate(inspection.followUpAt)}</p>}
                </li>
              ))}
              {inspections.length === 0 && <li className="p-4"><EmptyState compact title="No inspections recorded" description="Inspections can be recorded from the Inspections workspace." /></li>}
            </ul>
            {can(user, "inspections.create") && <div className="border-t border-ink-950/8 px-3.5 py-2.5"><Link href={`/app/inspections?project=${project.id}`} className="btn btn-secondary btn-sm">Record an inspection for this project</Link></div>}
          </section>

          <section className="card">
            <SectionHeader title="Project issues" description="Structured issues with severity, deadlines and resolution records." />
            <ul className="divide-y divide-ink-950/8">
              {issues.map((issue) => (
                <li key={issue.id} className="px-3.5 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12.5px] font-medium text-ink-900">{issue.title}</p>
                    <div className="flex gap-1.5"><StatusPill status={issue.severity} /><StatusPill status={issue.status} /></div>
                  </div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-ink-600">{issue.description}</p>
                  <p className="mt-0.5 text-[10.5px] text-ink-400">Resolution deadline {formatDate(issue.resolutionDeadline)}{issue.resolutionNote ? ` · ${issue.resolutionNote}` : ""}</p>
                  {can(user, "issues.manage") && issue.status !== "resolved" && <IssueUpdateForm issueId={issue.id} staff={staff} />}
                </li>
              ))}
              {issues.length === 0 && <li className="p-4 text-[11.5px] text-ink-500">No issues recorded for this project.</li>}
            </ul>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="card">
            <SectionHeader title="Project record" />
            <dl className="grid gap-3 p-3.5">
              <InfoPair label="Reference" value={project.ref} mono />
              <InfoPair label="Ward" value={record.wardName} />
              <InfoPair label="Category" value={humanize(project.category)} />
              <InfoPair label="Department" value={project.department ?? "—"} />
                            <InfoPair
                label="Project budget"
                value={
                  project.budget !== null
                    ? `₦${Number(project.budget).toLocaleString("en-NG", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}`
                    : "Not specified"
                }
              />
              <InfoPair label="Project manager" value={record.manager ?? "Unassigned"} />
              <InfoPair label="Start date" value={formatDate(project.startDate)} />
              <InfoPair label="Planned completion" value={formatDate(project.plannedEndDate)} />
              <InfoPair label="Verified completion" value={project.verifiedAt ? formatDate(project.verifiedAt) : "Not verified"} />
              <InfoPair label="Public visibility" value={isPublic ? "Published" : "Internal only"} />
            </dl>
            <div className="border-t border-ink-950/8 p-3.5">
              {can(user, "projects.edit") ? (
  <ProjectStatusForm
    projectId={project.id}
    current={project.status}
    canPublish={can(user, "projects.publish")}
    isPublic={isPublic}
    budgetIsPublic={project.budgetIsPublic}
  />
) : (
  <p className="text-[11px] text-ink-500">Your role can view but not change project status.</p>
)}</div>
          </section>

          <section className="card">
            <SectionHeader title="Evidence and media" description="Private evidence is only visible to authorised officers." />
            <div className="grid grid-cols-2 gap-2 p-3.5">
              {photos.length === 0 && <p className="col-span-2 text-[11px] text-ink-500">No project photographs uploaded. Field report evidence is attached to reports.</p>}
              {photos.map((photo) => (
                <figure key={photo.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mediaUrl(photo.id)} alt={photo.caption ?? "Project evidence"} className="aspect-[4/3] w-full rounded-sm border border-ink-950/10 object-cover" />
                  <figcaption className="mt-1 text-[10px] text-ink-500">{photo.caption ?? "Evidence"}</figcaption>
                </figure>
              ))}
            </div>
          </section>

          <section className="card">
            <SectionHeader title="Linked field reports" action={<Link href="/app/field-reports" className="text-[11px] font-semibold text-forest-800 hover:underline">All</Link>} />
            <ul className="divide-y divide-ink-950/8">
              {reports.length === 0 && <li className="px-3.5 py-3 text-[11px] text-ink-500">No reports linked to this project.</li>}
              {reports.map((report) => (
                <li key={report.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <Link href={`/app/field-reports/${report.id}`} className="min-w-0 truncate text-[11.5px] font-medium text-ink-900 hover:underline">{report.title}</Link>
                  <StatusPill status={report.status} />
                </li>
              ))}
            </ul>
          </section>
          <div className="card p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-800"><MapPin className="size-3.5 text-forest-700" aria-hidden /> Location</p>
            <p className="mt-1 text-[11px] text-ink-600">{project.location ?? "No location description recorded."}{project.lat && project.lng ? ` · ${project.lat.toFixed(4)}, ${project.lng.toFixed(4)}` : " · No coordinates recorded"}</p>
            <p className="mt-1 text-[10px] text-ink-400">Coordinates are operational reference points, not verified boundaries.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
