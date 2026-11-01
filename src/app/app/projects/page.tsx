import Link from "next/link";
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { Filter, Plus } from "lucide-react";
import { db } from "@/db";
import { projectMilestones, projects, users, wards } from "@/db/schema";
import { can, guardPage } from "@/lib/auth";
import { canAccessWard, projectVisibility } from "@/lib/scope";
import { PROJECT_CATEGORIES, PROJECT_STATUSES, humanize } from "@/lib/constants";
import { formatDate, percent } from "@/lib/utils";
import { EmptyState, PageHeader, Progress, StatusPill } from "@/components/ui";
import { Modal } from "@/components/interactive";
import { ProjectCreateForm } from "@/components/forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Development projects" };

export default async function AppProjectsPage({ searchParams }: { searchParams: Promise<{ status?: string; ward?: string; q?: string }> }) {
  const user = await guardPage("projects.view");
  const params = await searchParams;
  const scope = await projectVisibility(user);
  const wardFilter = params.ward ? Number(params.ward) : null;

  const rows = await db
    .select({
      id: projects.id,
      ref: projects.ref,
      title: projects.title,
      status: projects.status,
      category: projects.category,
      wardName: wards.name,
      wardId: wards.id,
      plannedEndDate: projects.plannedEndDate,
      updatedAt: projects.updatedAt,
      isPublic: projects.isPublic,
      manager: users.name,
      location: projects.location,
    })
    .from(projects)
    .innerJoin(wards, eq(wards.id, projects.wardId))
    .leftJoin(users, eq(users.id, projects.managerId))
    .where(
      and(
        scope,
        params.status ? sql`${projects.status} = ${params.status}` : undefined,
        wardFilter ? eq(projects.wardId, wardFilter) : undefined,
        params.q ? or(sql`${projects.title} ilike ${"%" + params.q + "%"}`, sql`${projects.ref} ilike ${"%" + params.q + "%"}`) : undefined,
      ),
    )
    .orderBy(desc(projects.updatedAt));

  const ids = rows.map((row) => row.id);
  const milestones = ids.length ? await db.select({ projectId: projectMilestones.projectId, status: projectMilestones.status }).from(projectMilestones).where(inArray(projectMilestones.projectId, ids)) : [];
  const wardRows = await db.select({ id: wards.id, name: wards.name }).from(wards).orderBy(wards.name);
  const staff = await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.role, ["ward_manager", "field_officer", "contractor", "chief_of_staff"])).orderBy(users.name);

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        eyebrow="Development monitoring"
        title="Projects"
        description={user.role === "contractor" ? "Only projects explicitly assigned to you. Internal administration and citizen data are not visible." : "Approved projects with milestone evidence. A project is only complete after authorised verification."}
        actions={
          can(user, "projects.create") ? (
            <Modal trigger={<span className="btn btn-primary btn-sm"><Plus className="size-3.5" aria-hidden /> New project</span>} title="Create a development project" description="New projects start internal. Add milestones, then request publication." wide>
              <ProjectCreateForm wards={wardRows.filter((ward) => canAccessWard(user, ward.id))} staff={staff} />
            </Modal>
          ) : undefined
        }
      />

      <form className="card mb-4 flex flex-wrap items-end gap-2 p-3" method="get">
        <div className="min-w-[12rem] flex-1">
          <label className="label" htmlFor="q">Search</label>
          <input className="input" id="q" name="q" defaultValue={params.q ?? ""} placeholder="Project title or reference" />
        </div>
        <div>
          <label className="label" htmlFor="status">Status</label>
          <select className="select" id="status" name="status" defaultValue={params.status ?? ""}>
            <option value="">All statuses</option>
            {PROJECT_STATUSES.map((status) => <option key={status} value={status}>{humanize(status)}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="ward">Ward</label>
          <select className="select" id="ward" name="ward" defaultValue={params.ward ?? ""}>
            <option value="">All wards</option>
            {wardRows.map((ward) => <option key={ward.id} value={ward.id}>{ward.name}</option>)}
          </select>
        </div>
        <button className="btn btn-secondary btn-sm" type="submit"><Filter className="size-3.5" aria-hidden /> Apply</button>
        <Link href="/app/projects" className="btn btn-ghost btn-sm">Reset</Link>
      </form>

      <div className="card overflow-hidden">
        <div className="table-wrap hidden md:block">
          <table className="data-table">
            <thead><tr><th>Project</th><th>Ward</th><th>Category</th><th>Status</th><th>Progress</th><th>Target</th><th>Visibility</th></tr></thead>
            <tbody>
              {rows.map((project) => {
                const rowsForProject = milestones.filter((milestone) => milestone.projectId === project.id);
                const approved = rowsForProject.filter((milestone) => ["approved", "completed"].includes(milestone.status)).length;
                return (
                  <tr key={project.id}>
                    <td>
                      <Link href={`/app/projects/${project.id}`} className="font-medium text-ink-900 hover:text-forest-800 hover:underline underline-offset-2">{project.title}</Link>
                      <p className="mt-0.5 font-mono text-[10px] text-ink-400">{project.ref}</p>
                    </td>
                    <td className="text-ink-600">{project.wardName}</td>
                    <td className="text-ink-600">{humanize(project.category)}</td>
                    <td><StatusPill status={project.status} /></td>
                    <td className="min-w-[8rem]"><Progress value={percent(approved, rowsForProject.length)} label={`${approved}/${rowsForProject.length}`} /></td>
                    <td className="whitespace-nowrap text-[11px] text-ink-600">{formatDate(project.plannedEndDate)}</td>
                    <td>{project.isPublic ? <span className="pill pill-green">Public</span> : <span className="pill pill-neutral">Internal</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <ul className="divide-y divide-ink-950/8 md:hidden">
          {rows.map((project) => {
            const rowsForProject = milestones.filter((milestone) => milestone.projectId === project.id);
            const approved = rowsForProject.filter((milestone) => ["approved", "completed"].includes(milestone.status)).length;
            return (
              <li key={project.id} className="p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/app/projects/${project.id}`} className="text-[13px] font-semibold text-ink-900">{project.title}</Link>
                  <StatusPill status={project.status} />
                </div>
                <p className="mt-1 text-[11px] text-ink-500">{project.wardName} · {humanize(project.category)} · target {formatDate(project.plannedEndDate)}</p>
                <div className="mt-2"><Progress value={percent(approved, rowsForProject.length)} label={`${approved}/${rowsForProject.length} milestones`} /></div>
              </li>
            );
          })}
        </ul>
        {rows.length === 0 && <div className="p-5"><EmptyState title="No projects match this view" description="Adjust the filters, or create a project if your role permits." /></div>}
      </div>
    </div>
  );
}
