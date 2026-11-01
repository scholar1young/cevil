import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db } from "@/db";
import { projectIssues, projects, users, wards } from "@/db/schema";
import { can, guardPage } from "@/lib/auth";
import { visibleProjectIds, wardVisibility } from "@/lib/scope";
import { humanize } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { EmptyState, PageHeader, PriorityTag, StatusPill } from "@/components/ui";
import { IssueForm, IssueUpdateForm } from "@/components/forms";
import { Modal } from "@/components/interactive";

export const dynamic = "force-dynamic";
export const metadata = { title: "Issues and escalations" };

export default async function IssuesPage() {
  const user = await guardPage("issues.create");
  const scope = wardVisibility(user, projectIssues.wardId);
  const [rows, projectIds, staff] = await Promise.all([
    db.select({ issue: projectIssues, projectTitle: projects.title, wardName: wards.name, assignee: users.name }).from(projectIssues).leftJoin(projects, eq(projects.id, projectIssues.projectId)).leftJoin(wards, eq(wards.id, projectIssues.wardId)).leftJoin(users, eq(users.id, projectIssues.assigneeId)).where(and(scope, inArray(projectIssues.status, ["open", "acknowledged", "in_progress", "resolved"]))).orderBy(desc(projectIssues.createdAt)),
    visibleProjectIds(user),
    db.select({ id: users.id, name: users.name }).from(users).orderBy(users.name),
  ]);
  const projectRows = await db.select({ id: projects.id, title: projects.title, wardId: projects.wardId }).from(projects).where(projectIds === null ? undefined : projectIds.length ? inArray(projects.id, projectIds) : eq(projects.id, -1));
  const urgent = rows.filter((row) => row.issue.severity === "urgent" && row.issue.status !== "resolved");

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Priority management"
        title="Issues and escalations"
        description="Structured issues with severity, owners and resolution deadlines. Urgent unresolved issues appear on the Chairman's dashboard."
        actions={
          <Modal trigger={<span className="btn btn-primary btn-sm"><Plus className="size-3.5" aria-hidden /> Raise issue</span>} title="Raise a project or infrastructure issue" wide>
            <IssueForm projects={projectRows} staff={staff} />
          </Modal>
        }
      />
      {urgent.length > 0 && <p className="mb-3 rounded-md border border-danger/25 bg-danger-tint px-3 py-2 text-[11.5px] font-medium text-[#7f2226]">{urgent.length} urgent issue{urgent.length === 1 ? "" : "s"} unresolved — these require immediate intervention.</p>}
      <div className="space-y-2.5">
        {rows.length === 0 && <EmptyState title="No issues recorded" description="Issues raised from inspections or field reports appear here." />}
        {rows.map(({ issue, projectTitle, wardName, assignee }) => (
          <article key={issue.id} className="card p-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap gap-1.5"><StatusPill status={issue.severity} /><StatusPill status={issue.status} /></div>
                <h2 className="mt-1.5 text-[13px] font-semibold text-ink-950">{issue.title}</h2>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-600">{issue.description}</p>
                <p className="mt-1 text-[10.5px] text-ink-400">{projectTitle ? <Link href={`/app/projects/${issue.projectId}`} className="text-forest-800 underline underline-offset-2">{projectTitle}</Link> : "No project"}{wardName ? ` · ${wardName}` : ""} · {assignee ? `assigned to ${assignee}` : "unassigned"} · deadline {formatDate(issue.resolutionDeadline)}</p>
                {issue.resolutionNote && <p className="mt-1 text-[10.5px] text-forest-800">Resolution: {issue.resolutionNote}</p>}
              </div>
            </div>
            {can(user, "issues.manage") && issue.status !== "resolved" && <IssueUpdateForm issueId={issue.id} staff={staff} />}
          </article>
        ))}
      </div>
    </div>
  );
}
