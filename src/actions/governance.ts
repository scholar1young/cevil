"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  complaintUpdates,
  complaints,
  fieldReports,
  instructions,
  notifications,
  projectInspections,
  projectIssues,
  projectMilestones,
  projectUpdates,
  projects,
  reportReviews,
  taskComments,
  tasks,
  users,
} from "@/db/schema";
import { audit, notify, requirePermission, type SessionUser } from "@/lib/auth";
import { canAccessFieldReport, canAccessWard } from "@/lib/scope";
import { parseDateInput, parseNumber, reference, slugify, str } from "@/lib/utils";
import type { ActionResult } from "@/lib/action-result";
import type { ComplaintStatus, MilestoneStatus, Priority, ReportStatus, TaskStatus } from "@/lib/constants";
import { COMPLAINT_STATUSES, PROJECT_STATUSES, TASK_STATUSES } from "@/lib/constants";

function fail(message: string): ActionResult {
  return { ok: false, message };
}

async function projectRecipients(projectId: number) {
  const rows = await db
    .select({ managerId: projects.managerId, contractorId: projects.contractorId, title: projects.title })
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1);
  return rows[0];
}

async function chairmanId() {
  const rows = await db.select({ id: users.id }).from(users).where(eq(users.role, "chairman")).limit(1);
  return rows[0]?.id ?? null;
}

/* ------------------------------------------------------------------ */
/* Projects                                                           */
/* ------------------------------------------------------------------ */

export async function createProjectAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("projects.create");
  } catch {
    return fail("Your role cannot create projects.");
  }
  const title = str(formData.get("title"));
  const description = str(formData.get("description"));
  const wardId = parseNumber(formData.get("wardId"));
  const category = str(formData.get("category"));
    const budgetInput = str(formData.get("budget")).trim();
  const budget = budgetInput === "" ? null : budgetInput;

  if (
    budget !== null &&
    (!/^\d{1,12}(\.\d{1,2})?$/.test(budget) || Number(budget) < 0)
  ) {
    return fail("Enter a valid project budget in naira.");
  }
  if (title.length < 4) return fail("Enter a project title of at least 4 characters.");
  if (description.length < 20) return fail("Describe the project in at least 20 characters.");
  if (!wardId || !canAccessWard(user, wardId)) return fail("Select a ward within your authorised scope.");
  if (!category) return fail("Select a project category.");

  const ref = reference("CEV/PROJ");
  const baseSlug = slugify(title);
  const existing = await db.select({ id: projects.id }).from(projects).where(eq(projects.slug, baseSlug)).limit(1);
  const slug = existing.length ? `${baseSlug}-${ref.slice(-4).toLowerCase()}` : baseSlug;

  const [project] = await db
    .insert(projects)
    .values({
      ref,
      slug,
      title,
      category,
      description,
      budget,
      publicSummary: str(formData.get("publicSummary")) || null,
      wardId,
      location: str(formData.get("location")) || null,
      lat: parseNumber(formData.get("lat")),
      lng: parseNumber(formData.get("lng")),
      department: str(formData.get("department")) || null,
      managerId: parseNumber(formData.get("managerId")) ?? user.id,
      contractorId: parseNumber(formData.get("contractorId")),
      startDate: parseDateInput(formData.get("startDate")),
      plannedEndDate: parseDateInput(formData.get("plannedEndDate")),
      status: "planned",
      isPublic: false,
      createdBy: user.id,
    })
    .returning({ id: projects.id });

  await audit(user, "project.create", "project", project.id, { ref, title });
  await notify(parseNumber(formData.get("managerId")), {
    title: `New project assigned: ${title}`,
    body: `${ref} was created by ${user.name}.`,
    kind: "assignment",
    link: `/app/projects/${project.id}`,
    dedupeKey: `project-create-${project.id}`,
  });
  revalidatePath("/app/projects");
  revalidatePath("/projects");
  return { ok: true, message: `Project ${ref} created. Milestones can be added on the project page.`, redirect: `/app/projects/${project.id}` };
}

export async function updateProjectAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("projects.edit");
  } catch {
    return fail("Your role cannot edit projects.");
  }
  const id = parseNumber(formData.get("projectId"));
  if (!id) return fail("Project not found.");
  const status = str(formData.get("status")) as (typeof PROJECT_STATUSES)[number];
  const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  const project = rows[0];
  if (!project) return fail("Project not found.");
  if (!canAccessWard(user, project.wardId)) return fail("This project is outside your authorised territory.");
  if (!PROJECT_STATUSES.includes(status)) return fail("Unknown project status.");

  const patch: Partial<typeof projects.$inferInsert> = { status, updatedAt: new Date() };
  if (status === "completed") {
    if (user.role !== "chairman" && user.role !== "chief_of_staff") {
      return fail("Project completion requires executive verification.");
    }
    patch.completedAt = new Date();
    patch.verifiedBy = user.id;
    patch.verifiedAt = new Date();
  }
  await db.update(projects).set(patch).where(eq(projects.id, id));
  await db.insert(projectUpdates).values({
    projectId: id,
    authorId: user.id,
    kind: status === "completed" ? "completion" : "note",
    title: `Project status set to ${status.replaceAll("_", " ")}`,
    body: str(formData.get("note")) || null,
    isPublic: false,
  });
  await audit(user, "project.status", "project", id, { from: project.status, to: status });
  await notify(project.contractorId, {
    title: `Project update: ${project.title}`,
    body: `Status is now ${status.replaceAll("_", " ")}.`,
    kind: "milestone",
    link: `/app/projects/${id}`,
    dedupeKey: `project-status-${id}-${status}-${Date.now()}`,
  });
  revalidatePath(`/app/projects/${id}`);
  revalidatePath("/app/projects");
  return { ok: true, message: "Project status updated and recorded in the audit trail." };
}

export async function toggleProjectVisibilityAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("projects.publish");
  } catch {
    return fail("Only the Chairman can publish project information.");
  }
  const id = parseNumber(formData.get("projectId"));
  if (!id) return fail("Project not found.");
  const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  const project = rows[0];
  if (!project) return fail("Project not found.");
  const next = !project.isPublic;
  await db.update(projects).set({ isPublic: next, updatedAt: new Date() }).where(eq(projects.id, id));
  await db.insert(projectUpdates).values({
    projectId: id,
    authorId: user.id,
    kind: "note",
    title: next ? "Published to the public portal" : "Removed from the public portal",
    isPublic: false,
  });
  await audit(user, next ? "project.publish" : "project.unpublish", "project", id, { ref: project.ref });
  revalidatePath(`/app/projects/${id}`);
  revalidatePath("/projects");
  revalidatePath(`/projects/${id}`);
  return { ok: true, message: next ? "Project is now visible on the public portal." : "Project removed from public view." };
}
export async function toggleProjectBudgetVisibilityAction(
  formData: FormData,
): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("projects.publish");
  } catch {
    return fail("Only the Chairman can change public budget visibility.");
  }

  const id = parseNumber(formData.get("projectId"));
  if (!id) return fail("Project not found.");

  const rows = await db
    .select()
    .from(projects)
    .where(eq(projects.id, id))
    .limit(1);

  const project = rows[0];
  if (!project) return fail("Project not found.");

  if (!project.budget) {
    return fail("Add a project budget before publishing it.");
  }

  const next = !project.budgetIsPublic;

  await db
    .update(projects)
    .set({ budgetIsPublic: next, updatedAt: new Date() })
    .where(eq(projects.id, id));

  await audit(
    user,
    next ? "project.budget_publish" : "project.budget_unpublish",
    "project",
    id,
    { ref: project.ref },
  );

  revalidatePath(`/app/projects/${id}`);
  revalidatePath("/projects");
  revalidatePath(`/projects/${id}`);

  return {
    ok: true,
    message: next
      ? "Project budget is now visible publicly."
      : "Project budget is now private.",
  };
}

export async function addMilestoneAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("projects.edit");
  } catch {
    return fail("Your role cannot add milestones.");
  }
  const projectId = parseNumber(formData.get("projectId"));
  const title = str(formData.get("title"));
  if (!projectId) return fail("Project not found.");
  if (title.length < 3) return fail("Enter a milestone name.");
  const rows = await db.select({ wardId: projects.wardId, title: projects.title }).from(projects).where(eq(projects.id, projectId)).limit(1);
  if (!rows[0] || !canAccessWard(user, rows[0].wardId)) return fail("Project not found in your scope.");
  const count = await db.select({ id: projectMilestones.id }).from(projectMilestones).where(eq(projectMilestones.projectId, projectId));
  const [milestone] = await db
    .insert(projectMilestones)
    .values({
      projectId,
      title,
      description: str(formData.get("description")) || null,
      position: count.length + 1,
      plannedStart: parseDateInput(formData.get("plannedStart")),
      plannedEnd: parseDateInput(formData.get("plannedEnd")),
      responsibleParty: str(formData.get("responsibleParty")) || null,
      deliverables: str(formData.get("deliverables")) || null,
      evidenceRequirement: str(formData.get("evidenceRequirement")) || null,
      status: "planned",
    })
    .returning({ id: projectMilestones.id });
  await audit(user, "milestone.create", "project_milestone", milestone.id, { projectId, title });
  revalidatePath(`/app/projects/${projectId}`);
  return { ok: true, message: "Milestone added to the project schedule." };
}

export async function submitMilestoneAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("reports.create");
  } catch {
    return fail("Your role cannot submit milestone evidence.");
  }
  const id = parseNumber(formData.get("milestoneId"));
  if (!id) return fail("Milestone not found.");
  const rows = await db
    .select({ milestone: projectMilestones, project: projects })
    .from(projectMilestones)
    .innerJoin(projects, eq(projects.id, projectMilestones.projectId))
    .where(eq(projectMilestones.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) return fail("Milestone not found.");
  if (!canAccessWard(user, row.project.wardId)) return fail("This milestone is outside your authorised territory.");
  if (["approved", "completed", "cancelled"].includes(row.milestone.status)) return fail("This milestone is already closed.");
  await db
    .update(projectMilestones)
    .set({ status: "awaiting_inspection", submittedAt: new Date(), updatedAt: new Date() })
    .where(eq(projectMilestones.id, id));
  await db.insert(projectUpdates).values({
    projectId: row.project.id,
    milestoneId: id,
    authorId: user.id,
    kind: "progress",
    title: `Evidence submitted: ${row.milestone.title}`,
    body: str(formData.get("note")) || "Milestone submitted for inspection.",
    isPublic: false,
  });
  await audit(user, "milestone.submit", "project_milestone", id, { projectId: row.project.id });
  await notify(row.project.managerId, {
    title: `Milestone awaiting review: ${row.milestone.title}`,
    body: `${row.project.title} — submitted by ${user.name}.`,
    kind: "review",
    link: `/app/projects/${row.project.id}`,
    dedupeKey: `milestone-submit-${id}-${Date.now()}`,
  });
  revalidatePath(`/app/projects/${row.project.id}`);
  revalidatePath("/app/inspections");
  return { ok: true, message: "Submitted for inspection. A reviewer will verify the evidence." };
}

export async function reviewMilestoneAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("milestones.review");
  } catch {
    return fail("Your role cannot review milestones.");
  }
  const id = parseNumber(formData.get("milestoneId"));
  const decisionRaw = str(formData.get("decision")) as MilestoneStatus;
  const comment = str(formData.get("comment"));
  if (!id) return fail("Milestone not found.");
  if (!["approved", "delayed", "blocked", "in_progress"].includes(decisionRaw)) return fail("Unsupported review decision.");
  if (comment.length < 5) return fail("Record a review comment so the decision is accountable.");
  const rows = await db
    .select({ milestone: projectMilestones, project: projects })
    .from(projectMilestones)
    .innerJoin(projects, eq(projects.id, projectMilestones.projectId))
    .where(eq(projectMilestones.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) return fail("Milestone not found.");
  if (!canAccessWard(user, row.project.wardId)) return fail("This milestone is outside your authorised territory.");

  await db
    .update(projectMilestones)
    .set({ status: decisionRaw, reviewedAt: new Date(), reviewedBy: user.id, reviewComment: comment, updatedAt: new Date() })
    .where(eq(projectMilestones.id, id));
  await db.insert(projectUpdates).values({
    projectId: row.project.id,
    milestoneId: id,
    authorId: user.id,
    kind: "milestone_review",
    title: `Milestone ${decisionRaw.replaceAll("_", " ")}: ${row.milestone.title}`,
    body: comment,
    isPublic: decisionRaw === "approved",
  });
  if (decisionRaw === "approved") {
    const all = await db.select({ status: projectMilestones.status }).from(projectMilestones).where(eq(projectMilestones.projectId, row.project.id));
    const open = all.filter((m) => !["approved", "completed", "cancelled"].includes(m.status));
    if (open.length === 0) {
      await db.update(projects).set({ status: "awaiting_inspection", updatedAt: new Date() }).where(eq(projects.id, row.project.id));
    } else if (row.project.status === "planned") {
      await db.update(projects).set({ status: "in_progress", updatedAt: new Date() }).where(eq(projects.id, row.project.id));
    }
  }
  await audit(user, "milestone.review", "project_milestone", id, { decision: decisionRaw, comment });
  await notify(row.project.contractorId, {
    title: `Milestone ${decisionRaw.replaceAll("_", " ")}: ${row.milestone.title}`,
    body: comment,
    kind: decisionRaw === "approved" ? "milestone" : "rejection",
    link: `/app/projects/${row.project.id}`,
    dedupeKey: `milestone-review-${id}-${Date.now()}`,
  });
  revalidatePath(`/app/projects/${row.project.id}`);
  return {
    ok: true,
    message:
      decisionRaw === "approved"
        ? "Milestone approved. Project completion still requires executive verification."
        : "Decision recorded and shared with the responsible party.",
  };
}

export async function recordInspectionAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("inspections.create");
  } catch {
    return fail("Your role cannot record inspections.");
  }
  const projectId = parseNumber(formData.get("projectId"));
  const findings = str(formData.get("findings"));
  const outcomeRaw = str(formData.get("outcome")) as "pass" | "corrections_required" | "fail";
  if (!projectId) return fail("Select a project.");
  if (findings.length < 10) return fail("Record findings of at least 10 characters.");
  if (!["pass", "corrections_required", "fail"].includes(outcomeRaw)) return fail("Select an inspection outcome.");
  const rows = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  const project = rows[0];
  if (!project || !canAccessWard(user, project.wardId)) return fail("Project not found in your scope.");

  const checklist: { item: string; passed: boolean; note?: string }[] = [];
  ["Checklist item 1", "Checklist item 2"].forEach(() => {});
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("check_") && str(value)) {
      checklist.push({ item: str(value), passed: true });
    }
    if (key.startsWith("fail_") && str(value)) {
      checklist.push({ item: str(value), passed: false });
    }
  }

  const [inspection] = await db
    .insert(projectInspections)
    .values({
      projectId,
      milestoneId: parseNumber(formData.get("milestoneId")),
      inspectorId: user.id,
      visitedAt: parseDateInput(formData.get("visitedAt")) ?? new Date(),
      checklist,
      findings,
      outcome: outcomeRaw,
      followUpAt: parseDateInput(formData.get("followUpAt")),
    })
    .returning({ id: projectInspections.id });

  await db.insert(projectUpdates).values({
    projectId,
    milestoneId: parseNumber(formData.get("milestoneId")),
    authorId: user.id,
    kind: "inspection",
    title: `Site inspection — ${outcomeRaw.replaceAll("_", " ")}`,
    body: findings,
    isPublic: false,
  });
  if (outcomeRaw !== "pass") {
    await db.insert(projectIssues).values({
      projectId,
      title: `Inspection follow-up required: ${project.title}`,
      description: findings,
      severity: outcomeRaw === "fail" ? "urgent" : "high",
      status: "open",
      wardId: project.wardId,
      reportedBy: user.id,
      assigneeId: project.managerId,
      resolutionDeadline: parseDateInput(formData.get("followUpAt")),
    });
  }
  await audit(user, "inspection.create", "project_inspection", inspection.id, { projectId, outcome: outcomeRaw });
  await notify(project.managerId, {
    title: `Inspection recorded: ${project.title}`,
    body: `Outcome: ${outcomeRaw.replaceAll("_", " ")}.`,
    kind: "inspection",
    link: `/app/projects/${projectId}`,
    dedupeKey: `inspection-${inspection.id}`,
  });
  revalidatePath(`/app/projects/${projectId}`);
  revalidatePath("/app/inspections");
  revalidatePath("/app/issues");
  return { ok: true, message: "Inspection recorded with an audit entry." };
}

export async function createIssueAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("issues.create");
  } catch {
    return fail("Your role cannot raise issues.");
  }
  const title = str(formData.get("title"));
  const description = str(formData.get("description"));
  const projectId = parseNumber(formData.get("projectId"));
  if (title.length < 5) return fail("Enter a specific issue title.");
  if (description.length < 10) return fail("Describe the issue in at least 10 characters.");
  let wardId: number | null = null;
  if (projectId) {
    const rows = await db.select({ wardId: projects.wardId }).from(projects).where(eq(projects.id, projectId)).limit(1);
    if (!rows[0]) return fail("Project not found.");
    if (!canAccessWard(user, rows[0].wardId)) return fail("This project is outside your territory.");
    wardId = rows[0].wardId;
  }
  const [issue] = await db
    .insert(projectIssues)
    .values({
      projectId,
      wardId,
      title,
      description,
      severity: (str(formData.get("severity")) as Priority) || "high",
      status: "open",
      assigneeId: parseNumber(formData.get("assigneeId")),
      resolutionDeadline: parseDateInput(formData.get("resolutionDeadline")),
      reportedBy: user.id,
    })
    .returning({ id: projectIssues.id });
  await audit(user, "issue.create", "project_issue", issue.id, { projectId, title });
  await notify(parseNumber(formData.get("assigneeId")), {
    title: `Issue assigned: ${title}`,
    body: description.slice(0, 160),
    kind: "urgent",
    link: "/app/issues",
    dedupeKey: `issue-create-${issue.id}`,
  });
  revalidatePath("/app/issues");
  revalidatePath("/app/dashboard");
  return { ok: true, message: "Issue raised and assigned for follow-up." };
}

export async function updateIssueAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("issues.manage");
  } catch {
    return fail("Your role cannot manage issues.");
  }
  const id = parseNumber(formData.get("issueId"));
  const status = str(formData.get("status"));
  if (!id) return fail("Issue not found.");
  const rows = await db.select().from(projectIssues).where(eq(projectIssues.id, id)).limit(1);
  const issue = rows[0];
  if (!issue) return fail("Issue not found.");
  if (issue.wardId && !canAccessWard(user, issue.wardId)) return fail("This issue is outside your authorised territory.");
  const allowed = ["open", "acknowledged", "in_progress", "resolved", "closed"];
  if (!allowed.includes(status)) return fail("Unknown issue status.");
  const resolution = str(formData.get("resolutionNote"));
  if (status === "resolved" && resolution.length < 5) return fail("Record the action taken before resolving an issue.");
  await db
    .update(projectIssues)
    .set({
      status: status as "open",
      resolutionNote: resolution || issue.resolutionNote,
      resolvedAt: status === "resolved" ? new Date() : issue.resolvedAt,
      assigneeId: parseNumber(formData.get("assigneeId")) ?? issue.assigneeId,
      updatedAt: new Date(),
    })
    .where(eq(projectIssues.id, id));
  await audit(user, "issue.update", "project_issue", id, { status });
  revalidatePath("/app/issues");
  revalidatePath("/app/dashboard");
  return { ok: true, message: "Issue updated." };
}

/* ------------------------------------------------------------------ */
/* Field report review                                                */
/* ------------------------------------------------------------------ */


export async function reviewFieldReportAction(
  formData: FormData,
): Promise<ActionResult> {
  let user: SessionUser;

  try {
    user = await requirePermission("reports.review");
  } catch {
    return fail("Your role cannot review field reports.");
  }

  const id = parseNumber(formData.get("reportId"));
  const rawDecision = str(formData.get("decision"));
  const comment = str(formData.get("comment"));

  const validDecisions = [
    "approved",
    "rejected",
    "returned",
    "under_review",
  ] as const;

  if (!id) return fail("Report not found.");

  if (
    !validDecisions.includes(
      rawDecision as (typeof validDecisions)[number],
    )
  ) {
    return fail(`Unsupported decision: ${rawDecision || "(empty)"}.`);
  }

  const decision = rawDecision as (typeof validDecisions)[number];

  if (comment.trim().length < 5) {
    return fail("Add a review comment explaining the decision.");
  }

  const rows = await db
    .select()
    .from(fieldReports)
    .where(eq(fieldReports.id, id))
    .limit(1);

  const report = rows[0];

  if (!report) return fail("Report not found.");

  const hasAccess = await canAccessFieldReport(user, {
    id: report.id,
    wardId: report.wardId,
    submittedById: report.submittedById,
    projectId: report.projectId,
  });

  if (!hasAccess) {
    return fail("This report is outside your authorised scope.");
  }

  await db
    .update(fieldReports)
    .set({
      status: decision,
      reviewerId: user.id,
      reviewedAt: new Date(),
      reviewComment: comment.trim(),
      updatedAt: new Date(),
    })
    .where(eq(fieldReports.id, id));

  await db.insert(reportReviews).values({
    reportId: id,
    reviewerId: user.id,
    decision,
    comment: comment.trim(),
  });

  if (decision === "approved" && report.projectId) {
    await db.insert(projectUpdates).values({
      projectId: report.projectId,
      milestoneId: report.milestoneId,
      authorId: user.id,
      kind: "progress",
      title: `Field evidence approved: ${report.title}`,
      body: comment.trim(),
      isPublic: false,
    });
  }

  await audit(user, `report.${decision}`, "field_report", id, {
    ref: report.ref,
    comment: comment.trim(),
  });

  await notify(report.submittedById, {
    title: `Field report ${decision.replaceAll("_", " ")}`,
    body: `${report.ref} — ${comment.trim()}`,
    kind:
      decision === "rejected" || decision === "returned"
        ? "rejection"
        : "review",
    link: "/app/field-reports",
    dedupeKey: `report-review-${id}-${Date.now()}`,
  });

  revalidatePath("/app/field-reports");
  revalidatePath(`/app/field-reports/${id}`);
  revalidatePath("/app/dashboard");

  return {
    ok: true,
    message: `Report ${decision.replaceAll("_", " ")}. Reviewer and comment recorded.`,
  };
}


/* ------------------------------------------------------------------ */
/* Citizen complaints                                                 */
/* ------------------------------------------------------------------ */

export async function updateComplaintAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("complaints.manage");
  } catch {
    return fail("Your role cannot manage complaints.");
  }
  const id = parseNumber(formData.get("complaintId"));
  if (!id) return fail("Complaint not found.");
  const rows = await db.select().from(complaints).where(eq(complaints.id, id)).limit(1);
  const complaint = rows[0];
  if (!complaint) return fail("Complaint not found.");
  if (complaint.wardId && !canAccessWard(user, complaint.wardId)) return fail("This complaint is outside your authorised territory.");

  const status = str(formData.get("status")) as ComplaintStatus;
  const publicNote = str(formData.get("publicNote"));
  const internalNote = str(formData.get("internalNote"));
  const assignTo = parseNumber(formData.get("assignedTo"));
  if (status && !COMPLAINT_STATUSES.includes(status)) return fail("Unknown complaint status.");
  if (status === "resolved" && str(formData.get("resolutionSummary")).length < 10) {
    return fail("Record the action taken before resolving a complaint.");
  }

  await db
    .update(complaints)
    .set({
      status: status || complaint.status,
      assignedTo: assignTo ?? complaint.assignedTo,
      priority: (str(formData.get("priority")) as Priority) || complaint.priority,
      resolutionSummary: str(formData.get("resolutionSummary")) || complaint.resolutionSummary,
      resolvedAt: status === "resolved" || status === "closed" ? new Date() : complaint.resolvedAt,
      isEscalated: str(formData.get("escalate")) === "yes" ? true : complaint.isEscalated,
      updatedAt: new Date(),
    })
    .where(eq(complaints.id, id));

  if (publicNote) {
    await db.insert(complaintUpdates).values({ complaintId: id, authorId: user.id, body: publicNote, isPublic: true, statusChange: status || null });
  }
  if (internalNote) {
    await db.insert(complaintUpdates).values({ complaintId: id, authorId: user.id, body: internalNote, isPublic: false });
  }
  await audit(user, "complaint.update", "complaint", id, { status, escalated: str(formData.get("escalate")) === "yes" });
  if (str(formData.get("escalate")) === "yes") {
    await notify(await chairmanId(), {
      title: `Complaint escalated: ${complaint.ref}`,
      body: str(formData.get("internalNote")) || "Escalated for executive attention.",
      kind: "escalation",
      link: `/app/complaints/${id}`,
      dedupeKey: `complaint-escalation-${id}-${Date.now()}`,
    });
  }
  revalidatePath("/app/complaints");
  revalidatePath(`/app/complaints/${id}`);
  return { ok: true, message: "Complaint updated. Public and internal notes are kept separate." };
}

/* ------------------------------------------------------------------ */
/* Tasks, instructions                                                */
/* ------------------------------------------------------------------ */

export async function createTaskAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("tasks.create");
  } catch {
    return fail("Your role cannot create tasks.");
  }
  const title = str(formData.get("title"));
  const assigneeId = parseNumber(formData.get("assigneeId"));
  if (title.length < 4) return fail("Enter a task title.");
  if (!assigneeId) return fail("Choose a responsible officer.");
  const wardId = parseNumber(formData.get("wardId"));
  if (wardId && !canAccessWard(user, wardId)) return fail("Select a ward within your scope.");
  const ref = reference("CEV/TASK");
  const [task] = await db
    .insert(tasks)
    .values({
      ref,
      title,
      description: str(formData.get("description")) || null,
      priority: (str(formData.get("priority")) as Priority) || "normal",
      assigneeId,
      wardId,
      projectId: parseNumber(formData.get("projectId")),
      department: str(formData.get("department")) || null,
      dueAt: parseDateInput(formData.get("dueAt")),
      deliverables: str(formData.get("deliverables")) || null,
      status: "not_started",
      createdBy: user.id,
    })
    .returning({ id: tasks.id });
  await audit(user, "task.create", "task", task.id, { ref, assigneeId });
  await notify(assigneeId, {
    title: `New task assigned: ${title}`,
    body: `Due ${str(formData.get("dueAt")) || "date not set"} · ${ref}`,
    kind: "assignment",
    link: "/app/tasks",
    dedupeKey: `task-create-${task.id}`,
  });
  revalidatePath("/app/tasks");
  return { ok: true, message: `Task ${ref} created and the responsible officer notified.` };
}

export async function updateTaskAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("tasks.view");
  } catch {
    return fail("Your role cannot update tasks.");
  }
  const id = parseNumber(formData.get("taskId"));
  const status = str(formData.get("status")) as TaskStatus;
  if (!id) return fail("Task not found.");
  if (!TASK_STATUSES.includes(status)) return fail("Unknown task status.");
  const rows = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
  const task = rows[0];
  if (!task) return fail("Task not found.");
  const isOwner = task.assigneeId === user.id;
  const canReview = ["chairman", "chief_of_staff", "ward_manager"].includes(user.role);
  if (!isOwner && !canReview) return fail("You can only update tasks assigned to you.");
  if (task.wardId && !canAccessWard(user, task.wardId) && !isOwner) return fail("This task is outside your scope.");
  if (status === "completed" && !canReview) {
    return fail("Completion must be verified by a reviewer. Submit for review instead.");
  }
  await db
    .update(tasks)
    .set({
      status,
      completionNote: str(formData.get("completionNote")) || task.completionNote,
      completedAt: status === "completed" ? new Date() : task.completedAt,
      reviewerId: status === "completed" ? user.id : task.reviewerId,
      reviewComment: str(formData.get("reviewComment")) || task.reviewComment,
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, id));
  const note = str(formData.get("completionNote")) || str(formData.get("reviewComment"));
  if (note) await db.insert(taskComments).values({ taskId: id, authorId: user.id, body: note });
  await audit(user, "task.status", "task", id, { status });
  await notify(task.createdBy, {
    title: `Task ${status.replaceAll("_", " ")}: ${task.title}`,
    body: note || undefined,
    kind: "review",
    link: "/app/tasks",
    dedupeKey: `task-status-${id}-${Date.now()}`,
  });
  revalidatePath("/app/tasks");
  revalidatePath("/app/dashboard");
  return { ok: true, message: "Task updated and history recorded." };
}

export async function addTaskCommentAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("tasks.view");
  } catch {
    return fail("Your role cannot comment on tasks.");
  }
  const taskId = parseNumber(formData.get("taskId"));
  const body = str(formData.get("body"));
  if (!taskId || body.length < 2) return fail("Write a comment first.");
  await db.insert(taskComments).values({ taskId, authorId: user.id, body });
  revalidatePath("/app/tasks");
  return { ok: true, message: "Comment added." };
}

export async function issueInstructionAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("instructions.issue");
  } catch {
    return fail("Your role cannot issue official instructions.");
  }
  const recipientId = parseNumber(formData.get("recipientId"));
  const subject = str(formData.get("subject"));
  const requiredAction = str(formData.get("requiredAction"));
  if (!recipientId) return fail("Select a recipient.");
  if (subject.length < 5) return fail("Enter an instruction subject.");
  if (requiredAction.length < 15) return fail("Describe the required action in at least 15 characters.");
  const ref = reference("CEV/INS");
  const [instruction] = await db
    .insert(instructions)
    .values({
      ref,
      issuedById: user.id,
      recipientId,
      subject,
      requiredAction,
      taskId: parseNumber(formData.get("taskId")),
      dueAt: parseDateInput(formData.get("dueAt")),
      reviewStatus: "pending",
    })
    .returning({ id: instructions.id });
  await audit(user, "instruction.issue", "instruction", instruction.id, { ref, recipientId });
  await notify(recipientId, {
    title: `Official instruction: ${subject}`,
    body: `${ref} — acknowledge and complete by the deadline.`,
    kind: "instruction",
    link: "/app/instructions",
    dedupeKey: `instruction-${instruction.id}`,
  });
  revalidatePath("/app/instructions");
  return { ok: true, message: `Instruction ${ref} issued and the recipient notified.` };
}

export async function updateInstructionAction(formData: FormData): Promise<ActionResult> {
  let user: SessionUser;
  try {
    user = await requirePermission("instructions.acknowledge");
  } catch {
    return fail("Your role cannot update instructions.");
  }
  const id = parseNumber(formData.get("instructionId"));
  const action = str(formData.get("action"));
  if (!id) return fail("Instruction not found.");
  const rows = await db.select().from(instructions).where(eq(instructions.id, id)).limit(1);
  const instruction = rows[0];
  if (!instruction) return fail("Instruction not found.");
  if (instruction.recipientId !== user.id && instruction.issuedById !== user.id) return fail("This instruction is not addressed to you.");
  const patch: Partial<typeof instructions.$inferInsert> = { updatedAt: new Date() };
  if (action === "acknowledge") {
    patch.acknowledgedAt = new Date();
    patch.reviewStatus = "acknowledged";
  } else if (action === "progress") {
    patch.reviewStatus = "in_progress";
  } else if (action === "complete") {
    const evidence = str(formData.get("completionEvidence"));
    if (evidence.length < 10) return fail("Record completion evidence before marking complete.");
    patch.completionEvidence = evidence;
    patch.completedAt = new Date();
    patch.reviewStatus = "completed";
  } else {
    return fail("Unsupported instruction action.");
  }
  await db.update(instructions).set(patch).where(eq(instructions.id, id));
  await audit(user, `instruction.${action}`, "instruction", id, {});
  await notify(instruction.issuedById, {
    title: `Instruction ${action === "complete" ? "completed" : action}: ${instruction.subject}`,
    body: str(formData.get("completionEvidence")) || undefined,
    kind: "instruction",
    link: "/app/instructions",
    dedupeKey: `instruction-update-${id}-${Date.now()}`,
  });
  revalidatePath("/app/instructions");
  return { ok: true, message: action === "complete" ? "Completion evidence recorded for review." : "Instruction updated." };
}

export async function markNotificationsReadAction(): Promise<ActionResult> {
  const user = await requirePermission("dashboard.view");
  await db.update(notifications).set({ isRead: true }).where(and(eq(notifications.userId, user.id), eq(notifications.isRead, false)));
  revalidatePath("/app/notifications");
  revalidatePath("/app/dashboard");
  return { ok: true, message: "All notifications marked as read." };
}
