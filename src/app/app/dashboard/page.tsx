import Link from "next/link";
import { and, asc, desc, eq, gte, inArray, isNotNull, lt, ne, or, sql } from "drizzle-orm";
import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  CircleAlert,
  Clock,
  Plus,
  ShieldAlert,
  TriangleAlert,
} from "lucide-react";
import { db } from "@/db";
import {
  complaintUpdates,
  complaints,
  events,
  fieldReports,
  instructions,
  projectInspections,
  projectIssues,
  projectMilestones,
  projectUpdates,
  projects,
  reportReviews,
  tasks,
  wards,
} from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { projectVisibility, wardVisibility } from "@/lib/scope";
import { getBranding } from "@/lib/settings";
import { formatDate, formatDateTime, relativeTime, daysUntil, percent } from "@/lib/utils";
import { humanize } from "@/lib/constants";
import { Alert, EmptyState, PageHeader, Progress, SectionHeader, Stat, StatusPill } from "@/components/ui";
import { ActionRow } from "@/components/ui";
import { GeoOverview, type GeoPoint } from "@/components/geo-overview";

export const dynamic = "force-dynamic";
export const metadata = { title: "Command overview" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { denied } = await searchParams;
  const user = await requireUser();
  const branding = await getBranding();
  const now = new Date();
  const pScope = await projectVisibility(user);
  const reportScope = user.role === "field_officer" ? eq(fieldReports.submittedById, user.id) : wardVisibility(user, fieldReports.wardId);
  const complaintScope = wardVisibility(user, complaints.wardId);
  const taskScope = user.role === "field_officer" || user.role === "contractor" ? eq(tasks.assigneeId, user.id) : wardVisibility(user, tasks.wardId);
  const issueScope = wardVisibility(user, projectIssues.wardId);

  const projectRows = await db
    .select({
      id: projects.id,
      ref: projects.ref,
      title: projects.title,
      status: projects.status,
      wardName: wards.name,
      plannedEndDate: projects.plannedEndDate,
      updatedAt: projects.updatedAt,
      managerId: projects.managerId,
      contractorId: projects.contractorId,
      isPublic: projects.isPublic,
      lat: projects.lat,
      lng: projects.lng,
    })
    .from(projects)
    .innerJoin(wards, eq(wards.id, projects.wardId))
    .where(and(pScope, ne(projects.status, "cancelled")))
    .orderBy(desc(projects.updatedAt));

  const projectIds = projectRows.map((row) => row.id);
  const milestoneRows = projectIds.length
    ? await db
        .select({ id: projectMilestones.id, projectId: projectMilestones.projectId, title: projectMilestones.title, status: projectMilestones.status, submittedAt: projectMilestones.submittedAt, plannedEnd: projectMilestones.plannedEnd })
        .from(projectMilestones)
        .where(inArray(projectMilestones.projectId, projectIds))
    : [];

  const [reports, openIssues, openComplaints, taskRows, inspections, upcoming, updates, recentComplaintUpdates, reviewQueue, wardRows, instructionRows] = await Promise.all([
    db.select({ id: fieldReports.id, ref: fieldReports.ref, title: fieldReports.title, status: fieldReports.status, priority: fieldReports.priority, ward: wards.name, submittedById: fieldReports.submittedById, createdAt: fieldReports.createdAt, eventAt: fieldReports.eventAt }).from(fieldReports).innerJoin(wards, eq(wards.id, fieldReports.wardId)).where(reportScope).orderBy(desc(fieldReports.createdAt)).limit(12),
    db.select({ id: projectIssues.id, title: projectIssues.title, severity: projectIssues.severity, status: projectIssues.status, deadline: projectIssues.resolutionDeadline, projectId: projectIssues.projectId, ward: wards.name }).from(projectIssues).leftJoin(wards, eq(wards.id, projectIssues.wardId)).where(and(issueScope, inArray(projectIssues.status, ["open", "acknowledged", "in_progress"]))).orderBy(desc(projectIssues.severity)).limit(12),
    db.select({ id: complaints.id, ref: complaints.ref, category: complaints.category, status: complaints.status, priority: complaints.priority, dueAt: complaints.responseDueAt, ward: wards.name, createdAt: complaints.createdAt }).from(complaints).leftJoin(wards, eq(wards.id, complaints.wardId)).where(and(complaintScope, ne(complaints.status, "closed"))).orderBy(desc(complaints.createdAt)).limit(20),
    db.select({ id: tasks.id, ref: tasks.ref, title: tasks.title, status: tasks.status, priority: tasks.priority, dueAt: tasks.dueAt, assigneeId: tasks.assigneeId }).from(tasks).where(taskScope).orderBy(asc(tasks.dueAt)).limit(40),
    db.select({ id: projectInspections.id, findings: projectInspections.findings, outcome: projectInspections.outcome, visitedAt: projectInspections.visitedAt, projectTitle: projects.title, projectId: projects.id }).from(projectInspections).innerJoin(projects, eq(projects.id, projectInspections.projectId)).where(pScope).orderBy(desc(projectInspections.visitedAt)).limit(4),
    db.select({ id: events.id, title: events.title, startsAt: events.startsAt, venue: events.venue, kind: events.kind, visibility: events.visibility }).from(events).where(gte(events.startsAt, now)).orderBy(asc(events.startsAt)).limit(5),
    db.select({ id: projectUpdates.id, projectId: projectUpdates.projectId, title: projectUpdates.title, kind: projectUpdates.kind, occurredAt: projectUpdates.occurredAt, projectTitle: projects.title }).from(projectUpdates).innerJoin(projects, eq(projects.id, projectUpdates.projectId)).where(pScope).orderBy(desc(projectUpdates.occurredAt)).limit(5),
    db.select({ id: complaintUpdates.id, complaintId: complaintUpdates.complaintId, body: complaintUpdates.body, isPublic: complaintUpdates.isPublic, createdAt: complaintUpdates.createdAt, ref: complaints.ref }).from(complaintUpdates).innerJoin(complaints, eq(complaints.id, complaintUpdates.complaintId)).where(complaintScope).orderBy(desc(complaintUpdates.createdAt)).limit(4),
    db.select({ id: reportReviews.id, reportId: reportReviews.reportId, decision: reportReviews.decision, createdAt: reportReviews.createdAt }).from(reportReviews).innerJoin(fieldReports, eq(fieldReports.id, reportReviews.reportId)).where(reportScope).orderBy(desc(reportReviews.createdAt)).limit(6),
    db.select({ id: wards.id, name: wards.name, lat: wards.lat, lng: wards.lng }).from(wards),
    db.select({ id: instructions.id, subject: instructions.subject, dueAt: instructions.dueAt, reviewStatus: instructions.reviewStatus }).from(instructions).where(and(or(eq(instructions.recipientId, user.id), eq(instructions.issuedById, user.id)), ne(instructions.reviewStatus, "completed"))).orderBy(asc(instructions.dueAt)).limit(3),
  ]);

  const activeProjects = projectRows.filter((row) => ["in_progress", "awaiting_inspection", "planned"].includes(row.status));
  const completed90 = projectRows.filter((row) => row.status === "completed");
  const delayed = projectRows.filter((row) => ["delayed", "blocked"].includes(row.status));
  const pendingReports = reports.filter((row) => ["submitted", "under_review"].includes(row.status));
  const overdueTasks = taskRows.filter((row) => row.dueAt && row.dueAt < now && !["completed"].includes(row.status));
  const awaitingReviewMilestones = milestoneRows.filter((row) => row.status === "awaiting_inspection");
  const escalatedComplaints = openComplaints.filter((row) => row.dueAt && row.dueAt < now);

  const attention: { title: string; meta: string; tone: "urgent" | "high" | "normal"; href: string; label: string }[] = [];
  for (const issue of openIssues.filter((row) => ["urgent", "high"].includes(row.severity)).slice(0, 4)) {
    attention.push({ title: issue.title, meta: `${issue.severity === "urgent" ? "Urgent" : "High"} issue · ${issue.ward ?? "LGA-wide"}${issue.deadline ? ` · deadline ${formatDate(issue.deadline)}` : ""}`, tone: issue.severity === "urgent" ? "urgent" : "high", href: "/app/issues", label: "Open issue" });
  }
  for (const complaint of escalatedComplaints.slice(0, 3)) {
    attention.push({ title: `${complaint.ref} — ${humanize(complaint.category)}`, meta: `Complaint past its response target · ${complaint.ward ?? "ward not set"}`, tone: "urgent", href: `/app/complaints/${complaint.id}`, label: "Review complaint" });
  }
  for (const task of overdueTasks.slice(0, 3)) {
    attention.push({ title: task.title, meta: `Overdue task · was due ${formatDate(task.dueAt)}`, tone: "high", href: "/app/tasks", label: "Open task" });
  }
  for (const milestone of awaitingReviewMilestones.slice(0, 3)) {
    const parent = projectRows.find((row) => row.id === milestone.projectId);
    attention.push({ title: `Milestone awaiting inspection: ${milestone.title}`, meta: `${parent?.title ?? "Project"} · submitted ${relativeTime(milestone.submittedAt)}`, tone: "normal", href: `/app/projects/${milestone.projectId}`, label: "Review evidence" });
  }
  for (const report of pendingReports.slice(0, 2)) {
    attention.push({ title: `Field report awaiting review: ${report.title}`, meta: `${report.ref} · ${report.ward} · ${relativeTime(report.createdAt)}`, tone: "normal", href: `/app/field-reports/${report.id}`, label: "Review report" });
  }

  const feed = [
    ...reports.slice(0, 5).map((report) => ({
      id: `r-${report.id}`,
      when: report.createdAt,
      title: `Field report ${humanize(report.status).toLowerCase()}: ${report.title}`,
      meta: `${report.ref} · ${report.ward}`,
      href: `/app/field-reports/${report.id}`,
      kind: "report" as const,
    })),
    ...updates.map((update) => ({
      id: `u-${update.id}`,
      when: update.occurredAt,
      title: update.title,
      meta: `${update.projectTitle} · ${humanize(update.kind)}`,
      href: `/app/projects/${update.projectId}`,
      kind: "project" as const,
    })),
    ...recentComplaintUpdates.map((update) => ({
      id: `c-${update.id}`,
      when: update.createdAt,
      title: `${update.isPublic ? "Public" : "Internal"} complaint update — ${update.ref}`,
      meta: update.body.slice(0, 90),
      href: `/app/complaints/${update.complaintId}`,
      kind: "complaint" as const,
    })),
  ]
    .sort((a, b) => b.when.getTime() - a.when.getTime())
    .slice(0, 8);

  const geoPoints: GeoPoint[] = [];
  for (const row of projectRows) {
    if (row.lat === null || row.lng === null) continue;
    geoPoints.push({ id: `p-${row.id}`, label: row.title, type: "project", status: row.status, lat: row.lat, lng: row.lng, ward: row.wardName, href: `/app/projects/${row.id}` });
  }
  for (const issue of openIssues) {
    const parent = projectRows.find((row) => row.id === issue.projectId);
    if (parent?.lat === null || parent?.lat === undefined || parent?.lng === null || parent?.lng === undefined) continue;
    geoPoints.push({ id: `i-${issue.id}`, label: issue.title, type: "issue", status: issue.severity, lat: parent.lat, lng: parent.lng, ward: issue.ward, href: "/app/issues" });
  }

  const reviewMap = new Map<number, string>();
  for (const review of reviewQueue) if (!reviewMap.has(review.reportId)) reviewMap.set(review.reportId, review.decision);

  const greeting = now.getHours() < 12 ? "Good morning" : now.getHours() < 17 ? "Good afternoon" : "Good evening";
  const isField = user.role === "field_officer";
  const isContractor = user.role === "contractor";

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        eyebrow={`${greeting}, ${user.name.split(" ").slice(-1)[0]}`}
        title={isField ? "My field workspace" : isContractor ? "Assigned project workspace" : "Operational picture"}
        description={
          isField
            ? "Your assigned reports, tasks and inspections. Reports are saved on this device first and synchronised when the server confirms receipt."
            : isContractor
              ? "Only projects explicitly assigned to you are shown. Internal administration, citizen complaints and other contractors are not visible."
              : `${branding.lgaName} · ${formatDate(now)}. Priority items first, then recent evidence and project progress.`
        }
        actions={
          <>
            {isField && (
              <Link href="/app/field-reports/new" className="btn btn-primary btn-sm">
                <Plus className="size-3.5" aria-hidden /> New field report
              </Link>
            )}
            {["chairman", "chief_of_staff", "ward_manager"].includes(user.role) && (
              <Link href="/app/reports" className="btn btn-secondary btn-sm">
                Executive reports <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            )}
            {isContractor && (
              <Link href="/app/projects" className="btn btn-secondary btn-sm">View assigned projects</Link>
            )}
          </>
        }
      />

      {denied && (
        <div className="mb-4">
          <Alert tone="warning" title="That area is outside your access" icon={<CircleAlert className="size-3.5" />}>
            Your role does not permit the requested workspace. If you need access, ask the Chairman&apos;s office to review your
            assignment. The attempt was refused on the server.
          </Alert>
        </div>
      )}

      {/* Key indicators */}
      <section aria-labelledby="indicators-heading" className="mb-5">
        <h2 id="indicators-heading" className="sr-only">Key operational indicators</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="Active projects" value={activeProjects.length} help="Planned, in progress or awaiting inspection" href="/app/projects" />
          <Stat label="Completed" value={completed90.filter((row) => row.updatedAt && now.getTime() - row.updatedAt.getTime() < 90 * 86_400_000).length} help="Verified in the last 90 days" href="/app/projects?status=completed" tone="positive" />
          <Stat label="Delayed / blocked" value={delayed.length} help="Needs intervention or a recovery plan" href="/app/projects?status=delayed" tone={delayed.length ? "attention" : "muted"} />
          <Stat label="Reports to review" value={pendingReports.length} help="Submitted or under review" href="/app/field-reports?status=submitted" />
          <Stat label="Open complaints" value={openComplaints.length} help={`${escalatedComplaints.length} past response target`} href="/app/complaints" tone={escalatedComplaints.length ? "attention" : "default"} />
          <Stat label="Overdue tasks" value={overdueTasks.length} help="Deadline passed, not completed" href="/app/tasks?status=overdue" tone={overdueTasks.length ? "attention" : "muted"} />
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <div className="space-y-4">
          {!isContractor && (
            <section className="card" aria-labelledby="attention-heading">
              <div className="flex items-start justify-between gap-3 border-b border-ink-950/8 bg-danger-tint/40 px-3.5 py-3">
                <div>
                  <h2 id="attention-heading" className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-950">
                    <ShieldAlert className="size-4 text-danger" aria-hidden /> Requires your attention
                  </h2>
                  <p className="mt-0.5 text-[11px] text-ink-600">Urgent matters first. Routine reviews are listed after them.</p>
                </div>
                <span className="pill pill-red">{attention.length} open</span>
              </div>
              {attention.length === 0 ? (
                <div className="px-3.5 py-8"><EmptyState compact title="Nothing needs your attention right now" description="No overdue tasks, unresolved urgent issues or complaints past their response target in your scope." /></div>
              ) : (
                <ul>
                  {attention.slice(0, 7).map((item) => (
                    <li key={`${item.href}-${item.title}`} className="border-b border-ink-950/6 last:border-0">
                      <Link href={item.href} className="group flex items-start gap-2.5 px-3.5 py-2.5 hover:bg-sand-50">
                        <span className={`mt-1 size-1.5 shrink-0 rounded-full ${item.tone === "urgent" ? "bg-danger" : item.tone === "high" ? "bg-amber-soft" : "bg-forest-500"}`} aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[12.5px] font-medium leading-snug text-ink-900 group-hover:text-forest-800">{item.title}</span>
                          <span className="mt-0.5 block text-[10.5px] text-ink-500">{item.meta}</span>
                        </span>
                        <span className="hidden shrink-0 items-center gap-1 text-[10.5px] font-semibold text-forest-800 sm:flex">{item.label} <ArrowRight className="size-3" aria-hidden /></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <section className="card" aria-labelledby="watchlist-heading">
            <SectionHeader
              title="Project watchlist"
              description="Approved milestone progress, with planned dates. Completion requires authorised verification."
              action={<Link href="/app/projects" className="text-[11px] font-semibold text-forest-800 underline-offset-4 hover:underline">All projects</Link>}
            />
            <ul className="divide-y divide-ink-950/8" id="watchlist-heading">
              {projectRows.slice(0, 5).map((project) => {
                const rows = milestoneRows.filter((milestone) => milestone.projectId === project.id);
                const approved = rows.filter((milestone) => ["approved", "completed"].includes(milestone.status)).length;
                const dueIn = daysUntil(project.plannedEndDate);
                return (
                  <li key={project.id} className="px-3.5 py-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link href={`/app/projects/${project.id}`} className="text-[12.5px] font-semibold text-ink-900 hover:text-forest-800 hover:underline underline-offset-2">{project.title}</Link>
                        <p className="mt-0.5 text-[10.5px] text-ink-500">{project.wardName} · {project.ref}{project.isPublic ? " · public" : " · internal"}</p>
                      </div>
                      <StatusPill status={project.status} />
                    </div>
                    <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-center">
                      <Progress value={percent(approved, rows.length)} label={`${approved}/${rows.length} milestones approved`} />
                      <p className="text-[10.5px] text-ink-500">
                        {project.plannedEndDate ? (dueIn !== null && dueIn < 0 ? `Target passed ${Math.abs(dueIn)} days ago` : `Due in ${dueIn} days`) : "No target date"}
                      </p>
                    </div>
                  </li>
                );
              })}
              {projectRows.length === 0 && <li className="px-3.5 py-8"><EmptyState compact title="No projects in your scope" description="Projects will appear here once they are created and assigned to you." /></li>}
            </ul>
          </section>

          <section className="card" aria-labelledby="geo-heading">
            <SectionHeader title="Operational geography" description="Projects and open issues with configured coordinates. List view provides an accessible alternative." />
            <div id="geo-heading">
              <GeoOverview points={geoPoints} notes={`${geoPoints.length} mapped records across ${wardRows.length} configured wards. Ward boundaries are not drawn because verified boundary data has not been imported.`} />
            </div>
          </section>
        </div>

        <div className="space-y-4">
          <section className="card" aria-labelledby="feed-heading">
            <SectionHeader title="Operational activity" description="Evidence submissions, inspections, project decisions and citizen updates." />
            <ol className="divide-y divide-ink-950/6" id="feed-heading">
              {feed.length === 0 && <li className="px-3.5 py-8"><EmptyState compact title="No recent activity" description="Activity appears as officers submit reports and update records." /></li>}
              {feed.map((item) => (
                <li key={item.id}>
                  <Link href={item.href} className="group flex items-start gap-2.5 px-3.5 py-2.5 hover:bg-sand-50">
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-sm border border-ink-950/10 bg-sand-50 text-ink-600">
                      {item.kind === "report" ? <ClipboardList className="size-3" aria-hidden /> : item.kind === "project" ? <ClipboardCheck className="size-3" aria-hidden /> : <TriangleAlert className="size-3" aria-hidden />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12px] font-medium leading-snug text-ink-900 group-hover:text-forest-800">{item.title}</span>
                      <span className="mt-0.5 block truncate text-[10.5px] text-ink-500">{item.meta} · {relativeTime(item.when)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>

          <section className="card" aria-labelledby="reviews-heading">
            <SectionHeader title="Field evidence review queue" description="Reviewer decisions are recorded with comments." action={<Link href="/app/field-reports" className="text-[11px] font-semibold text-forest-800 underline-offset-4 hover:underline">Open queue</Link>} />
            <ul className="divide-y divide-ink-950/6" id="reviews-heading">
              {pendingReports.length === 0 && <li className="px-3.5 py-6 text-[11.5px] text-ink-500">No reports are waiting for review.</li>}
              {pendingReports.slice(0, 4).map((report) => (
                <li key={report.id} className="flex items-start justify-between gap-2 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <Link href={`/app/field-reports/${report.id}`} className="block text-[12px] font-medium text-ink-900 hover:underline underline-offset-2">{report.title}</Link>
                    <p className="mt-0.5 text-[10.5px] text-ink-500">{report.ref} · {report.ward} · event {formatDate(report.eventAt)}</p>
                    {reviewMap.has(report.id) && <p className="mt-0.5 text-[10px] text-ink-400">Last decision: {humanize(reviewMap.get(report.id) ?? "")}</p>}
                  </div>
                  <StatusPill status={report.status} />
                </li>
              ))}
            </ul>
          </section>

          <section className="card" aria-labelledby="inspections-heading">
            <SectionHeader title="Recent inspections" action={<Link href="/app/inspections" className="text-[11px] font-semibold text-forest-800 underline-offset-4 hover:underline">New inspection</Link>} />
            <ul className="divide-y divide-ink-950/6" id="inspections-heading">
              {inspections.length === 0 && <li className="px-3.5 py-6 text-[11.5px] text-ink-500">No inspections recorded in your scope.</li>}
              {inspections.map((inspection) => (
                <li key={inspection.id} className="px-3.5 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/app/projects/${inspection.projectId}`} className="text-[12px] font-medium text-ink-900 hover:underline underline-offset-2">{inspection.projectTitle}</Link>
                    <StatusPill status={inspection.outcome} />
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-relaxed text-ink-500">{inspection.findings}</p>
                  <p className="mt-0.5 text-[10px] text-ink-400">Visited {formatDate(inspection.visitedAt)}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="card" aria-labelledby="agenda-heading">
            <SectionHeader title="Upcoming official activity" action={<Link href="/app/calendar" className="text-[11px] font-semibold text-forest-800 underline-offset-4 hover:underline">Calendar</Link>} />
            <ul className="divide-y divide-ink-950/6" id="agenda-heading">
              {upcoming.length === 0 && <li className="px-3.5 py-6 text-[11.5px] text-ink-500">No scheduled activity.</li>}
              {upcoming.map((event) => (
                <li key={event.id} className="flex items-start gap-2.5 px-3.5 py-2.5">
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-sm border border-forest-800/15 bg-forest-50 text-forest-800">
                    <CalendarDays className="size-3.5" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium leading-snug text-ink-900">{event.title}</p>
                    <p className="mt-0.5 text-[10.5px] text-ink-500">{formatDateTime(event.startsAt)} · {event.venue ?? "Venue not set"}</p>
                    <p className="text-[10px] text-ink-400">{humanize(event.kind)}{event.visibility === "public" ? " · public" : ""}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {instructionRows.length > 0 && (
            <section className="card" aria-labelledby="instructions-heading">
              <SectionHeader title="Official instructions open" action={<Link href="/app/instructions" className="text-[11px] font-semibold text-forest-800 underline-offset-4 hover:underline">View</Link>} />
              <ul className="divide-y divide-ink-950/6" id="instructions-heading">
                {instructionRows.map((instruction) => (
                  <li key={instruction.id} className="flex items-start justify-between gap-2 px-3.5 py-2.5">
                    <div>
                      <p className="text-[12px] font-medium text-ink-900">{instruction.subject}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-[10.5px] text-ink-500"><Clock className="size-3" aria-hidden /> Due {formatDate(instruction.dueAt)}</p>
                    </div>
                    <StatusPill status={instruction.reviewStatus} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <section className="card">
          <SectionHeader title="Complaints by status" description="Open citizen reports in your scope." action={<Link href="/app/complaints" className="text-[11px] font-semibold text-forest-800 underline-offset-4 hover:underline">Manage</Link>} />
          <div className="space-y-2 p-3.5">
            {["received", "under_review", "assigned", "in_progress", "awaiting_verification", "resolved"].map((status) => {
              const count = openComplaints.filter((row) => row.status === status).length;
              const total = Math.max(1, openComplaints.length);
              return (
                <div key={status} className="flex items-center gap-2">
                  <span className="w-32 shrink-0 text-[11px] text-ink-600">{humanize(status)}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-sand-200">
                    <span className="block h-full rounded-full bg-forest-600" style={{ width: `${(count / total) * 100}%` }} />
                  </span>
                  <span className="w-5 text-right text-[11px] font-semibold text-ink-800" data-numeric>{count}</span>
                </div>
              );
            })}
            <p className="pt-1 text-[10px] leading-relaxed text-ink-400">Categories and workflow statuses are configurable. Counts reflect records visible to your role.</p>
          </div>
        </section>
        <section className="card">
          <SectionHeader title="Field report decisions" description="Reported ≠ reviewed ≠ verified. Decisions are recorded against each report." />
          <div className="grid grid-cols-3 gap-2 p-3.5">
            {[
              { label: "Reported", value: reports.length, help: "All submissions" },
              { label: "Reviewed", value: reports.filter((row) => ["approved", "rejected", "returned"].includes(row.status)).length, help: "Decision recorded" },
              { label: "Approved", value: reports.filter((row) => row.status === "approved").length, help: "Accepted evidence" },
            ].map((item) => (
              <div key={item.label} className="rounded-md border border-ink-950/10 bg-sand-50 px-2.5 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-500">{item.label}</p>
                <p className="mt-1 text-xl font-semibold text-forest-900" data-numeric>{item.value}</p>
                <p className="text-[10px] text-ink-400">{item.help}</p>
              </div>
            ))}
          </div>
          <div className="border-t border-ink-950/8">
            <ActionRow href="/app/reports" meta="Analytics, CSV exports and print-ready executive summaries">Generate an executive summary</ActionRow>
          </div>
        </section>
      </div>
    </div>
  );
}
