import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { projectInspections, projectMilestones, projects, users } from "@/db/schema";
import { guardPage } from "@/lib/auth";
import { visibleProjectIds } from "@/lib/scope";
import { humanize } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/utils";
import { EmptyState, PageHeader, StatusPill } from "@/components/ui";
import { InspectionForm } from "@/components/forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inspections" };

export default async function InspectionsPage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const user = await guardPage("inspections.create");
  const params = await searchParams;
  const ids = await visibleProjectIds(user);
  const projectRows = await db.select({ id: projects.id, title: projects.title, wardId: projects.wardId }).from(projects).where(ids === null ? undefined : ids.length ? inArray(projects.id, ids) : eq(projects.id, -1)).orderBy(projects.title);
  const milestones = projectRows.length ? await db.select({ id: projectMilestones.id, title: projectMilestones.title, projectId: projectMilestones.projectId }).from(projectMilestones).where(inArray(projectMilestones.projectId, projectRows.map((row) => row.id))) : [];
  const rows = await db
    .select({ inspection: projectInspections, projectTitle: projects.title, projectId: projects.id, inspector: users.name })
    .from(projectInspections)
    .innerJoin(projects, eq(projects.id, projectInspections.projectId))
    .leftJoin(users, eq(users.id, projectInspections.inspectorId))
    .where(ids === null ? undefined : ids.length ? inArray(projects.id, ids) : eq(projects.id, -1))
    .orderBy(desc(projectInspections.visitedAt))
    .limit(30);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader eyebrow="Verification" title="Inspections" description="Record site visits against projects and milestones. Non-pass outcomes automatically raise a follow-up issue." />
      <div className="grid gap-4 lg:grid-cols-[1fr_0.9fr]">
        <section className="card p-3.5">
          <h2 className="mb-2 text-[12.5px] font-semibold text-ink-900">Record an inspection</h2>
          {projectRows.length === 0 ? <EmptyState compact title="No projects in your scope" description="Inspection records require an assigned project." /> : <InspectionForm projects={projectRows} milestones={milestones} />}
        </section>
        <section className="card">
          <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Recent inspections</h2>
          <ul className="divide-y divide-ink-950/8">
            {rows.length === 0 && <li className="px-3.5 py-5 text-[11.5px] text-ink-500">No inspections recorded in your scope.</li>}
            {rows.map(({ inspection, projectTitle, projectId, inspector }) => (
              <li key={inspection.id} className="px-3.5 py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/app/projects/${projectId}`} className="text-[12px] font-medium text-ink-900 hover:underline underline-offset-2">{projectTitle}</Link>
                  <StatusPill status={inspection.outcome} />
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-ink-600">{inspection.findings}</p>
                <p className="mt-0.5 text-[10px] text-ink-400">{formatDateTime(inspection.visitedAt)} · {inspector ?? "Inspector"}{inspection.followUpAt ? ` · follow-up ${formatDate(inspection.followUpAt)}` : ""}</p>
                {inspection.checklist && inspection.checklist.length > 0 && <p className="mt-0.5 text-[10px] text-ink-500">{inspection.checklist.filter((item) => item.passed).length}/{inspection.checklist.length} checklist items passed · {humanize(inspection.outcome)}</p>}
              </li>
            ))}
          </ul>
        </section>
      </div>
      {params.project && <p className="mt-2 text-[10.5px] text-ink-400">Tip: the project page links directly to this inspection form with the project preselected.</p>}
    </div>
  );
}
