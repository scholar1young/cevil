import Link from "next/link";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db } from "@/db";
import { projects, tasks, users, wards } from "@/db/schema";
import { can, guardPage } from "@/lib/auth";
import { wardVisibility } from "@/lib/scope";
import { TASK_STATUSES, humanize } from "@/lib/constants";
import { formatDate, relativeTime } from "@/lib/utils";
import { EmptyState, PageHeader, PriorityTag, StatusPill } from "@/components/ui";
import { Modal } from "@/components/interactive";
import { TaskCommentForm, TaskCreateForm, TaskUpdateForm } from "@/components/forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tasks and follow-up" };

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ view?: string; status?: string; assignee?: string }> }) {
  const user = await guardPage("tasks.view");
  const params = await searchParams;
  const scope = user.role === "field_officer" || user.role === "contractor" ? eq(tasks.assigneeId, user.id) : wardVisibility(user, tasks.wardId);
  const rows = await db
    .select({ task: tasks, assignee: users.name, wardName: wards.name, projectTitle: projects.title })
    .from(tasks)
    .leftJoin(users, eq(users.id, tasks.assigneeId))
    .leftJoin(wards, eq(wards.id, tasks.wardId))
    .leftJoin(projects, eq(projects.id, tasks.projectId))
    .where(and(scope, params.status ? sql`${tasks.status} = ${params.status}` : undefined, params.assignee ? eq(tasks.assigneeId, Number(params.assignee)) : undefined))
    .orderBy(asc(tasks.dueAt));
  const [staff, wardRows, projectRows] = await Promise.all([
    db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.role, ["ward_manager", "field_officer", "chief_of_staff", "information_officer"])).orderBy(users.name),
    db.select({ id: wards.id, name: wards.name }).from(wards).orderBy(wards.name),
    db.select({ id: projects.id, title: projects.title, wardId: projects.wardId }).from(projects).orderBy(projects.title),
  ]);
  const board = params.view === "board";
  const overdue = rows.filter((row) => row.task.dueAt && row.task.dueAt < new Date() && row.task.status !== "completed");

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        eyebrow="Administrative accountability"
        title="Tasks and follow-up"
        description="Assignments with deadlines, deliverables and completion evidence. Overdue work is highlighted."
        actions={
          <>
            <Link href={board ? "/app/tasks" : "/app/tasks?view=board"} className="btn btn-secondary btn-sm">{board ? "List view" : "Kanban board"}</Link>
            {can(user, "tasks.create") && (
              <Modal trigger={<span className="btn btn-primary btn-sm"><Plus className="size-3.5" aria-hidden /> New task</span>} title="Create and assign a task" wide>
                <TaskCreateForm staff={staff} wards={wardRows} projects={projectRows} />
              </Modal>
            )}
          </>
        }
      />
      <div className="mb-3 flex flex-wrap gap-1.5">
        <Link href="/app/tasks" className={!params.status ? "pill pill-green" : "pill pill-neutral"}>All ({rows.length})</Link>
        {TASK_STATUSES.map((status) => (
          <Link key={status} href={`/app/tasks?status=${status}${board ? "&view=board" : ""}`} className={params.status === status ? "pill pill-green" : "pill pill-neutral"}>{humanize(status)} ({rows.filter((row) => row.task.status === status).length})</Link>
        ))}
        {overdue.length > 0 && <span className="pill pill-red">{overdue.length} overdue</span>}
      </div>

      {board ? (
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          {TASK_STATUSES.map((status) => (
            <section key={status} className="rounded-lg border border-ink-950/10 bg-white/70 p-2">
              <h2 className="mb-2 flex items-center justify-between px-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-500">{humanize(status)}<span className="text-ink-400">{rows.filter((row) => row.task.status === status).length}</span></h2>
              <ul className="space-y-1.5">
                {rows.filter((row) => row.task.status === status).map(({ task, assignee }) => (
                  <li key={task.id} className="rounded-md border border-ink-950/10 bg-white p-2">
                    <p className="text-[11.5px] font-medium leading-snug text-ink-900">{task.title}</p>
                    <p className="mt-0.5 text-[10px] text-ink-500">{assignee ?? "Unassigned"} · due {formatDate(task.dueAt)}</p>
                    <div className="mt-1"><StatusPill status={task.priority} /></div>
                    <TaskUpdateForm taskId={task.id} status={task.status} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          {rows.length === 0 && <EmptyState title="No tasks in your scope" description="Create a task to assign work with a clear deadline and deliverable." />}
          {rows.map(({ task, assignee, wardName, projectTitle }) => {
            const isOverdue = task.dueAt && task.dueAt < new Date() && task.status !== "completed";
            return (
              <article key={task.id} className={`card p-3.5 ${isOverdue ? "border-danger/30" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusPill status={task.status} />
                      <PriorityTag priority={task.priority} />
                      {isOverdue && <span className="pill pill-red">Overdue</span>}
                    </div>
                    <h2 className="mt-1.5 text-[13px] font-semibold text-ink-950">{task.title}</h2>
                    {task.description && <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-600">{task.description}</p>}
                    <p className="mt-1 text-[10.5px] text-ink-400"><span className="font-mono">{task.ref}</span> · {assignee ?? "Unassigned"}{wardName ? ` · ${wardName}` : ""}{projectTitle ? ` · ${projectTitle}` : ""} · due {formatDate(task.dueAt)}</p>
                    {task.deliverables && <p className="mt-1 rounded-sm bg-sand-100/70 px-2 py-1 text-[10.5px] text-ink-600">Deliverables: {task.deliverables}</p>}
                    {task.reviewComment && <p className="mt-1 text-[10.5px] text-forest-800">Review: {task.reviewComment}</p>}
                  </div>
                  <div className="w-full sm:w-44"><TaskUpdateForm taskId={task.id} status={task.status} /></div>
                </div>
                <TaskCommentForm taskId={task.id} />
                <p className="mt-1 text-[10px] text-ink-400">Created {relativeTime(task.createdAt)}{task.completedAt ? ` · completed ${formatDate(task.completedAt)}` : ""}</p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
