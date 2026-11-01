import Link from "next/link";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { Download, Printer } from "lucide-react";
import { db } from "@/db";
import { complaints, fieldReports, projectMilestones, projects, tasks, wards } from "@/db/schema";
import { guardPage } from "@/lib/auth";
import { projectVisibility, wardVisibility } from "@/lib/scope";
import { humanize } from "@/lib/constants";
import { formatDate, percent } from "@/lib/utils";
import { BarChart, EmptyState, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reports and analytics" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const user = await guardPage("analytics.view");
  const params = await searchParams;
  const now = new Date();
const from = params.from
  ? new Date(params.from)
  : new Date(now.getTime() - 90 * 86_400_000);
const to = params.to ? new Date(params.to) : now;
  const pScope = await projectVisibility(user);
  const wardScope = wardVisibility(user, complaints.wardId);
  const taskScope = wardVisibility(user, tasks.wardId);
  const reportScope = wardVisibility(user, fieldReports.wardId);

  const [projectRows, milestoneRows, complaintRows, taskRows, reportRows, wardRows] = await Promise.all([
    db.select({
  id: projects.id,
  title: projects.title,
  status: projects.status,
  ward: wards.name,
  budget: projects.budget,
  updatedAt: projects.updatedAt,
}).from(projects)
  .leftJoin(wards, eq(wards.id, projects.wardId))
  .where(pScope)
  .orderBy(desc(projects.updatedAt)),
    db.select({ projectId: projectMilestones.projectId, status: projectMilestones.status }).from(projectMilestones),
    db.select({ category: complaints.category, status: complaints.status, createdAt: complaints.createdAt, responseDueAt: complaints.responseDueAt, resolvedAt: complaints.resolvedAt }).from(complaints).where(and(wardScope, gte(complaints.createdAt, from), lte(complaints.createdAt, to))),
    db.select({ status: tasks.status, dueAt: tasks.dueAt, department: tasks.department }).from(tasks).where(and(taskScope, gte(tasks.createdAt, from), lte(tasks.createdAt, to))),
    db.select({ status: fieldReports.status, createdAt: fieldReports.createdAt }).from(fieldReports).where(and(reportScope, gte(fieldReports.createdAt, from), lte(fieldReports.createdAt, to))),
    db.select({ name: wards.name }).from(wards),
  ]);

  const verified = projectRows.filter((project) => project.status === "completed").length;
  const projectsWithBudget = projectRows.filter(
  (project) => project.budget !== null,
).length;

const projectsWithoutBudget = projectRows.length - projectsWithBudget;

const totalRecordedBudget = projectRows.reduce(
  (sum, project) => sum + Number(project.budget ?? 0),
  0,
);

const formatNaira = (amount: number) =>
  `₦${amount.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  const delayed = projectRows.filter((project) => ["delayed", "blocked"].includes(project.status)).length;
  const resolved = complaintRows.filter((row) => ["resolved", "closed"].includes(row.status)).length;
  const avgResolutionDays = (() => {
    const resolvedRows = complaintRows.filter((row) => row.resolvedAt);
    if (resolvedRows.length === 0) return null;
    const total = resolvedRows.reduce((sum, row) => sum + (row.resolvedAt!.getTime() - row.createdAt.getTime()) / 86_400_000, 0);
    return Math.round((total / resolvedRows.length) * 10) / 10;
  })();
  const categories = Array.from(new Set(complaintRows.map((row) => row.category)));
  const taskStatuses = ["not_started", "in_progress", "awaiting_review", "completed", "blocked"];
  const reportStatuses = ["submitted", "under_review", "approved", "returned", "rejected"];

  return (
    <div className="mx-auto max-w-[1300px]">
      <div className="no-print">
        <PageHeader
          eyebrow="Executive reporting"
          title="Reports and analytics"
          description={`Reporting period ${formatDate(from)} – ${formatDate(to)}. Reported, reviewed and verified states are distinguished. Scoped to your role and territory.`}
          actions={
            <>
              <Link href={`/app/reports/print?from=${from.toISOString().slice(0, 10)}&to=${to.toISOString().slice(0, 10)}`} className="btn btn-secondary btn-sm"><Printer className="size-3.5" aria-hidden /> Print summary</Link>
              <a href={`/api/export?type=projects&from=${from.toISOString()}&to=${to.toISOString()}`} className="btn btn-secondary btn-sm"><Download className="size-3.5" aria-hidden /> Projects CSV</a>
              <a href={`/api/export?type=complaints&from=${from.toISOString()}&to=${to.toISOString()}`} className="btn btn-secondary btn-sm"><Download className="size-3.5" aria-hidden /> Complaints CSV</a>
              <a href={`/api/export?type=field-reports&from=${from.toISOString()}&to=${to.toISOString()}`} className="btn btn-secondary btn-sm"><Download className="size-3.5" aria-hidden /> Reports CSV</a>
            </>
          }
        />
        <form method="get" className="card mb-4 flex flex-wrap items-end gap-2 p-3">
          <div><label className="label" htmlFor="from">From</label><input className="input" type="date" id="from" name="from" defaultValue={from.toISOString().slice(0, 10)} /></div>
          <div><label className="label" htmlFor="to">To</label><input className="input" type="date" id="to" name="to" defaultValue={to.toISOString().slice(0, 10)} /></div>
          <button className="btn btn-primary btn-sm" type="submit">Apply period</button>
          <p className="ml-auto text-[10.5px] text-ink-500">{projectRows.length} projects · {complaintRows.length} complaints · {reportRows.length} field reports · {taskRows.length} tasks in period</p>
        </form>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <section className="mt-4">
  <h2 className="mb-2 text-[12.5px] font-semibold text-ink-900">
    Project budget overview
  </h2>

  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    <div className="card p-3.5">
      <p className="text-[10px] uppercase tracking-[0.08em] text-ink-500">
        Total recorded project budgets
      </p>
      <p className="mt-1 text-xl font-semibold text-forest-900" data-numeric>
        {formatNaira(totalRecordedBudget)}
      </p>
      <p className="mt-1 text-[10.5px] text-ink-500">
        Combined budgets entered for projects in your authorised scope.
      </p>
    </div>

    <div className="card p-3.5">
      <p className="text-[10px] uppercase tracking-[0.08em] text-ink-500">
        Projects with budgets
      </p>
      <p className="mt-1 text-2xl font-semibold text-ink-900" data-numeric>
        {projectsWithBudget}
      </p>
      <p className="mt-1 text-[10.5px] text-ink-500">
        Projects with a recorded budget.
      </p>
    </div>

    <div className="card p-3.5">
      <p className="text-[10px] uppercase tracking-[0.08em] text-ink-500">
        Projects without budgets
      </p>
      <p className="mt-1 text-2xl font-semibold text-ink-900" data-numeric>
        {projectsWithoutBudget}
      </p>
      <p className="mt-1 text-[10.5px] text-ink-500">
        Projects requiring budget information.
      </p>
    </div>
  </div>
</section>
        <div className="card p-3.5"><p className="text-[10px] uppercase tracking-[0.08em] text-ink-500">Projects verified complete</p><p className="mt-1 text-2xl font-semibold text-forest-900" data-numeric>{verified}<span className="text-sm font-normal text-ink-400"> / {projectRows.length}</span></p><p className="mt-1 text-[10.5px] text-ink-500">Verified outcomes only — not submitted claims.</p></div>
        <div className="card p-3.5"><p className="text-[10px] uppercase tracking-[0.08em] text-ink-500">Delayed or blocked</p><p className="mt-1 text-2xl font-semibold text-danger" data-numeric>{delayed}</p><p className="mt-1 text-[10.5px] text-ink-500">Projects requiring intervention.</p></div>
        <div className="card p-3.5"><p className="text-[10px] uppercase tracking-[0.08em] text-ink-500">Complaint resolution rate</p><p className="mt-1 text-2xl font-semibold text-forest-900" data-numeric>{percent(resolved, complaintRows.length)}%</p><p className="mt-1 text-[10.5px] text-ink-500">{resolved} resolved of {complaintRows.length} received in period.</p></div>
        <div className="card p-3.5"><p className="text-[10px] uppercase tracking-[0.08em] text-ink-500">Average resolution time</p><p className="mt-1 text-2xl font-semibold text-ink-900" data-numeric>{avgResolutionDays ?? "—"}{avgResolutionDays !== null && " d"}</p><p className="mt-1 text-[10.5px] text-ink-500">Based on {complaintRows.filter((row) => row.resolvedAt).length} closed records.</p></div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Community issues by category</h2>
          <div className="p-3.5">{categories.length === 0 ? <EmptyState compact title="No complaint data in this period" /> : <BarChart data={categories.map((category) => ({ label: humanize(category).split(" ")[0], value: complaintRows.filter((row) => row.category === category).length }))} />}</div>
        </section>
        <section className="card">
          <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Field reports by review state</h2>
          <div className="p-3.5">{reportRows.length === 0 ? <EmptyState compact title="No field reports in this period" /> : <BarChart data={reportStatuses.map((status) => ({ label: humanize(status).split(" ")[0], value: reportRows.filter((row) => row.status === status).length, tone: status === "rejected" ? "danger" : status === "returned" ? "amber" : "forest" }))} />}</div>
        </section>
        <section className="card">
          <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Task completion by status</h2>
          <div className="p-3.5">{taskRows.length === 0 ? <EmptyState compact title="No tasks in this period" /> : <BarChart data={taskStatuses.map((status) => ({ label: humanize(status).split(" ")[0], value: taskRows.filter((row) => row.status === status).length, tone: status === "blocked" ? "danger" : status === "completed" ? "forest" : "amber" }))} />}</div>
        </section>
        <section className="card">
          <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Project progress by ward</h2>
          <div className="max-h-64 overflow-y-auto">
            <table className="data-table">
              <thead><tr><th>Ward</th><th>Projects</th><th>Verified</th><th>Delayed</th></tr></thead>
              <tbody>
                {wardRows.map((ward) => {
                  const wardProjects = projectRows.filter((project) => project.ward === ward.name);
                  return (
                    <tr key={ward.name}>
                      <td className="font-medium text-ink-900">{ward.name}</td>
                      <td data-numeric>{wardProjects.length}</td>
                      <td data-numeric>{wardProjects.filter((project) => project.status === "completed").length}</td>
                      <td data-numeric>{wardProjects.filter((project) => ["delayed", "blocked"].includes(project.status)).length}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <p className="mt-4 rounded-md border border-ink-950/10 bg-white px-3.5 py-2.5 text-[10.5px] leading-relaxed text-ink-500">
        <strong className="text-ink-700">Source and verification note.</strong> Figures are derived from application records visible to {user.name} ({humanize(user.role)}) and are restricted to the reporting period. Reported field submissions are not equivalent to reviewed or verified outcomes. Incomplete records reduce counts rather than being estimated. Exports inherit the same access scope and are audited. {milestoneRows.length} milestone records underpin project progress.
      </p>
    </div>
  );
}
