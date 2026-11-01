"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Plus, Save } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/interactive";
import type { Branding } from "@/lib/settings";
import {
  addMilestoneAction,
  addTaskCommentAction,
  createIssueAction,
  toggleProjectBudgetVisibilityAction,
  createProjectAction,
  createTaskAction,
  issueInstructionAction,
  recordInspectionAction,
  reviewFieldReportAction,
  reviewMilestoneAction,
  submitMilestoneAction,
  toggleProjectVisibilityAction,
  updateComplaintAction,
  updateInstructionAction,
  updateIssueAction,
  updateProjectAction,
  updateTaskAction,
} from "@/actions/governance";
import {
  changePasswordAction,
  createActionItemAction,
  createCorrespondenceAction,
  createEventAction,
  createStaffAction,
  createSurveyAction,
  createWardAction,
  logoutAction,
  saveAnnouncementAction,
  saveBrandingAction,
  saveNotificationPreferencesAction,
  saveProfileAction,
  setAnnouncementStatusAction,
  setStaffStatusAction,
  setStaffWardsAction,
  setSurveyStatusAction,
  toggleGalleryItemAction,
  updateCorrespondenceAction,
} from "@/actions/admin";
import { addProjectUpdateAction } from "@/actions/extra";
import { COMPLAINT_CATEGORIES, EVENT_KINDS, PROJECT_CATEGORIES, PROJECT_STATUSES, REPORT_CATEGORIES, TASK_STATUSES, humanize } from "@/lib/constants";
import { toDateTimeLocal } from "@/lib/dates";

export type Option = { id: number; name: string };
export type ProjectOption = { id: number; title: string; wardId: number };
export type MilestoneOption = { id: number; title: string; projectId: number };

function Row({ children, cols = 2 }: { children: React.ReactNode; cols?: 1 | 2 | 3 }) {
  return <div className={cols === 1 ? "space-y-3" : cols === 3 ? "grid gap-3 sm:grid-cols-3" : "grid gap-3 sm:grid-cols-2"}>{children}</div>;
}

function Field({ label, children, full, hint }: { label: string; children: React.ReactNode; full?: boolean; hint?: string }) {
  return (
    <div className={full ? "sm:col-span-2" : undefined}>
      <label className="label">{label}</label>
      {children}
      {hint && <p className="hint mt-1">{hint}</p>}
    </div>
  );
}

function Textarea({ name, placeholder, required, rows = 3, defaultValue }: { name: string; placeholder?: string; required?: boolean; rows?: number; defaultValue?: string }) {
  return <textarea className="textarea" name={name} rows={rows} placeholder={placeholder} required={required} defaultValue={defaultValue} />;
}

/* ------------------------------------------------------------------ */
/* Projects                                                           */
/* ------------------------------------------------------------------ */

export function ProjectCreateForm({ wards, staff }: { wards: Option[]; staff: Option[] }) {
  return (
    <ActionForm action={createProjectAction} className="space-y-3">
      <Row>
        <Field label="Project title" full>
          <input className="input" name="title" required minLength={4} placeholder="e.g. Community water point rehabilitation" />
        </Field>
        <Field label="Category">
          <select className="select" name="category" required defaultValue="roads_and_drainage">
            {PROJECT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {humanize(category)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Ward">
          <select className="select" name="wardId" required>
            <option value="">Select ward</option>
            {wards.map((ward) => (
              <option key={ward.id} value={ward.id}>
                {ward.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Location / community">
          <input className="input" name="location" placeholder="Community or landmark" />
        </Field>
        <Field label="Responsible department">
          <input className="input" name="department" placeholder="e.g. Works & Infrastructure" />
        </Field>
                <Field label="Project budget (₦)" hint="Optional. Enter the approved or estimated project budget in naira.">
          <input
            className="input"
            type="number"
            name="budget"
            min="0"
            step="0.01"
            placeholder="e.g. 25000000"
          />
        </Field>
        <Field label="Project manager">
          <select className="select" name="managerId" defaultValue="">
            <option value="">Assign to me</option>
            {staff.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Contractor / supervisor">
          <select className="select" name="contractorId" defaultValue="">
            <option value="">Not yet assigned</option>
            {staff.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Start date">
          <input className="input" type="date" name="startDate" />
        </Field>
        <Field label="Planned completion">
          <input className="input" type="date" name="plannedEndDate" />
        </Field>
        <Field label="Latitude (optional)">
          <input className="input" name="lat" inputMode="decimal" placeholder="8.4966" />
        </Field>
        <Field label="Longitude (optional)">
          <input className="input" name="lng" inputMode="decimal" placeholder="6.7744" />
        </Field>
        <Field label="Internal description" full hint="Not published. Public wording is controlled separately and released by the Chairman.">
          <Textarea name="description" required placeholder="Scope of works, deliverables and verification expectations" rows={3} />
        </Field>
        <Field label="Approved public summary" full hint="Only used when the Chairman publishes the project.">
          <Textarea name="publicSummary" placeholder="Short public explanation of the project" rows={2} />
        </Field>
      </Row>
      <p className="hint">New projects start private. Add milestones on the project page, then request publication.</p>
      <SubmitButton>
        <Plus className="size-3.5" aria-hidden /> Create project
      </SubmitButton>
    </ActionForm>
  );
}

export function ProjectStatusForm({
  projectId,
  current,
  canPublish,
  isPublic,
  budgetIsPublic,
}: {
  projectId: number;
  current: string;
  canPublish: boolean;
  isPublic: boolean;
  budgetIsPublic: boolean;
}) {
  return (
    <div className="space-y-2">
      <ActionForm action={updateProjectAction} className="space-y-2">
        <input type="hidden" name="projectId" value={projectId} />
        <Field label="Project status">
          <select className="select" name="status" defaultValue={current}>
            {PROJECT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {humanize(status)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status note">
          <input className="input" name="note" placeholder="Reason for the change (recorded in the timeline)" />
        </Field>
        <SubmitButton variant="secondary" size="sm">
          <Save className="size-3.5" aria-hidden /> Update status
        </SubmitButton>
      </ActionForm>

      {canPublish && (
        <div className="space-y-2">
          <ActionForm
            action={toggleProjectVisibilityAction}
            confirm={isPublic ? "Remove this project from the public portal?" : "Publish this project to the public portal?"}
          >
            <input type="hidden" name="projectId" value={projectId} />
            <SubmitButton variant={isPublic ? "secondary" : "primary"} size="sm" className="w-full">
              {isPublic ? "Withdraw from public portal" : "Publish to public portal"}
            </SubmitButton>
          </ActionForm>

          <ActionForm action={toggleProjectBudgetVisibilityAction}>
            <input type="hidden" name="projectId" value={projectId} />
            <input type="hidden" name="budgetIsPublic" value={String(budgetIsPublic)} />
            <SubmitButton variant="secondary" size="sm" className="w-full">
              {budgetIsPublic ? "Make project budget private" : "Publish project budget"}
            </SubmitButton>
          </ActionForm>
        </div>
      )}
    </div>
  );
}

export function MilestoneForm({ projectId }: { projectId: number }) {
  return (
    <ActionForm action={addMilestoneAction} className="space-y-2.5">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Milestone name">
        <input className="input" name="title" required placeholder="e.g. Drainage excavation" />
      </Field>
      <Row>
        <Field label="Planned start">
          <input className="input" type="date" name="plannedStart" />
        </Field>
        <Field label="Planned completion">
          <input className="input" type="date" name="plannedEnd" />
        </Field>
      </Row>
      <Field label="Responsible party">
        <input className="input" name="responsibleParty" placeholder="Contractor / department" />
      </Field>
      <Field label="Required evidence">
        <input className="input" name="evidenceRequirement" placeholder="What must be submitted for approval?" />
      </Field>
      <SubmitButton variant="secondary" size="sm">
        <Plus className="size-3.5" aria-hidden /> Add milestone
      </SubmitButton>
    </ActionForm>
  );
}

export function MilestoneReviewForm({ milestoneId }: { milestoneId: number }) {
  return (
    <ActionForm action={reviewMilestoneAction} className="mt-2 space-y-2">
      <input type="hidden" name="milestoneId" value={milestoneId} />
      <Field label="Review comment">
        <Textarea name="comment" required placeholder="Evidence checked and decision rationale" rows={2} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <SubmitButton name="decision" value="approved" size="sm" variant="primary">
          Approve
        </SubmitButton>
        <SubmitButton name="decision" value="in_progress" size="sm" variant="secondary">
          Return for correction
        </SubmitButton>
        <SubmitButton name="decision" value="delayed" size="sm" variant="secondary">
          Mark delayed
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

export function SubmitMilestoneForm({ milestoneId }: { milestoneId: number }) {
  return (
    <ActionForm action={submitMilestoneAction} className="mt-2 space-y-2">
      <input type="hidden" name="milestoneId" value={milestoneId} />
      <Field label="Submission note">
        <input className="input" name="note" placeholder="What was completed and what evidence is attached?" />
      </Field>
      <SubmitButton size="sm" variant="secondary">
        Submit for inspection
      </SubmitButton>
      <p className="hint">Attach photographs through a field report linked to this milestone.</p>
    </ActionForm>
  );
}

export function InspectionForm({ projects, milestones }: { projects: ProjectOption[]; milestones: MilestoneOption[] }) {
  const [projectId, setProjectId] = useState<string>("");
  const relevant = milestones.filter((milestone) => String(milestone.projectId) === projectId);
  return (
    <ActionForm action={recordInspectionAction} className="space-y-3">
      <Row>
        <Field label="Project">
          <select className="select" name="projectId" required value={projectId} onChange={(event) => setProjectId(event.target.value)}>
            <option value="">Select project</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Milestone (optional)">
          <select className="select" name="milestoneId" defaultValue="">
            <option value="">Whole project</option>
            {relevant.map((milestone) => (
              <option key={milestone.id} value={milestone.id}>
                {milestone.title}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Visit date">
          <input className="input" type="date" name="visitedAt" required defaultValue={new Date().toISOString().slice(0, 10)} />
        </Field>
        <Field label="Follow-up date">
          <input className="input" type="date" name="followUpAt" />
        </Field>
        <Field label="Checklist item verified">
          <input className="input" name="check_1" placeholder="e.g. Dimensions match drawing" />
        </Field>
        <Field label="Checklist item failed">
          <input className="input" name="fail_1" placeholder="e.g. Safety signage missing" />
        </Field>
        <Field label="Findings" full>
          <Textarea name="findings" required placeholder="What did you observe on site? Record discrepancies precisely." rows={3} />
        </Field>
      </Row>
      <div className="flex flex-wrap gap-2">
        <SubmitButton name="outcome" value="pass" size="sm">
          Pass
        </SubmitButton>
        <SubmitButton name="outcome" value="corrections_required" size="sm" variant="secondary">
          Corrections required
        </SubmitButton>
        <SubmitButton name="outcome" value="fail" size="sm" variant="secondary">
          Fail
        </SubmitButton>
      </div>
      <p className="hint">A non-pass outcome automatically raises a project issue for follow-up.</p>
    </ActionForm>
  );
}

export function IssueForm({ projects, staff, projectId }: { projects: ProjectOption[]; staff: Option[]; projectId?: number }) {
  return (
    <ActionForm action={createIssueAction} className="space-y-3">
      <Row>
        <Field label="Related project">
          <select className="select" name="projectId" defaultValue={projectId ?? ""}>
            <option value="">No specific project</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Severity">
          <select className="select" name="severity" defaultValue="high">
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="normal">Normal</option>
            <option value="low">Low</option>
          </select>
        </Field>
        <Field label="Issue title" full>
          <input className="input" name="title" required placeholder="Short, specific issue title" />
        </Field>
        <Field label="Description" full>
          <Textarea name="description" required placeholder="What is the problem and what intervention is needed?" rows={3} />
        </Field>
        <Field label="Assign to">
          <select className="select" name="assigneeId" defaultValue="">
            <option value="">Unassigned</option>
            {staff.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Resolution deadline">
          <input className="input" type="date" name="resolutionDeadline" />
        </Field>
      </Row>
      <SubmitButton size="sm">
        <Plus className="size-3.5" aria-hidden /> Raise issue
      </SubmitButton>
    </ActionForm>
  );
}

export function IssueUpdateForm({ issueId, staff }: { issueId: number; staff: Option[] }) {
  return (
    <ActionForm action={updateIssueAction} className="mt-3 space-y-2">
      <input type="hidden" name="issueId" value={issueId} />
      <Row>
        <Field label="Status">
          <select className="select" name="status" defaultValue="in_progress">
            <option value="open">Open</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="in_progress">In progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </Field>
        <Field label="Reassign to">
          <select className="select" name="assigneeId" defaultValue="">
            <option value="">Keep current</option>
            {staff.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Action taken / resolution note" full>
          <Textarea name="resolutionNote" rows={2} placeholder="Required when resolving an issue" />
        </Field>
      </Row>
      <SubmitButton size="sm" variant="secondary">
        Update issue
      </SubmitButton>
    </ActionForm>
  );
}

export function ProjectUpdateForm({ projectId }: { projectId: number }) {
  return (
    <ActionForm action={addProjectUpdateAction} className="space-y-2">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Timeline entry">
        <input className="input" name="title" required placeholder="e.g. Joint inspection completed" />
      </Field>
      <Field label="Detail">
        <Textarea name="body" rows={2} placeholder="What happened and what happens next?" />
      </Field>
      <SubmitButton size="sm" variant="secondary">
        Add timeline entry
      </SubmitButton>
    </ActionForm>
  );
}

/* ------------------------------------------------------------------ */
/* Field reports                                                      */
/* ------------------------------------------------------------------ */

export function ReportReviewForm({ reportId }: { reportId: number }) {
  return (
    <ActionForm action={reviewFieldReportAction} className="mt-3 space-y-2">
      <input type="hidden" name="reportId" value={reportId} />
      <Field label="Review comment">
        <Textarea name="comment" required rows={2} placeholder="Explain the decision for the field officer" />
      </Field>
      <div className="flex flex-wrap gap-2">
        <SubmitButton size="sm" name="decision" value="approved">
          Approve
        </SubmitButton>
        <SubmitButton size="sm" variant="secondary" name="decision" value="returned">
          Return for correction
        </SubmitButton>
        <SubmitButton size="sm" variant="secondary" name="decision" value="rejected">
          Reject
        </SubmitButton>
        <SubmitButton size="sm" variant="ghost" name="decision" value="under_review">
          Keep under review
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

export function FieldReportQuickForm({ wards, projects, milestones }: { wards: Option[]; projects: ProjectOption[]; milestones: MilestoneOption[] }) {
  const router = useRouter();
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const title = String(form.get("title") ?? "");
        const description = String(form.get("description") ?? "");
        const wardId = Number(form.get("wardId"));
        const params = new URLSearchParams({ title, description, wardId: String(wardId), category: String(form.get("category") ?? "routine_inspection") });
        const projectId = String(form.get("projectId") ?? "");
        if (projectId) params.set("projectId", projectId);
        router.push(`/app/field-reports/new?${params.toString()}`);
      }}
    >
      <Row>
        <Field label="Template">
          <select className="select" name="category" defaultValue="routine_inspection">
            {REPORT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {humanize(category)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Ward">
          <select className="select" name="wardId" required>
            <option value="">Select ward</option>
            {wards.map((ward) => (
              <option key={ward.id} value={ward.id}>
                {ward.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Linked project (optional)">
          <select className="select" name="projectId" defaultValue="">
            <option value="">No project</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Title" full>
          <input className="input" name="title" required placeholder="Short description of what you are reporting" />
        </Field>
        <Field label="Observation" full>
          <Textarea name="description" rows={2} placeholder="Initial notes — you can add photos and GPS on the next screen" />
        </Field>
      </Row>
      <p className="hint">{milestones.length} milestones available for linking on the report screen.</p>
      <SubmitButton>Open field report form</SubmitButton>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Complaints                                                         */
/* ------------------------------------------------------------------ */

export function ComplaintUpdateForm({ complaintId, staff }: { complaintId: number; staff: Option[] }) {
  return (
    <ActionForm action={updateComplaintAction} className="space-y-3">
      <input type="hidden" name="complaintId" value={complaintId} />
      <Row>
        <Field label="Status">
          <select className="select" name="status" defaultValue="">
            <option value="">Keep current</option>
            {COMPLAINT_CATEGORIES.length > 0 &&
              ["received", "under_review", "assigned", "in_progress", "awaiting_verification", "resolved", "closed", "reopened"].map((status) => (
                <option key={status} value={status}>
                  {humanize(status)}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Priority">
          <select className="select" name="priority" defaultValue="">
            <option value="">Keep current</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="normal">Normal</option>
            <option value="low">Low</option>
          </select>
        </Field>
        <Field label="Assign to">
          <select className="select" name="assignedTo" defaultValue="">
            <option value="">Keep current</option>
            {staff.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Escalate">
          <select className="select" name="escalate" defaultValue="no">
            <option value="no">No escalation</option>
            <option value="yes">Escalate to the Chairman</option>
          </select>
        </Field>
        <Field label="Public update" full hint="Visible to the resident through the tracking service. Never include personal data.">
          <Textarea name="publicNote" rows={2} placeholder="What the resident should know about progress" />
        </Field>
        <Field label="Internal note" full hint="Staff only. Not visible to the resident.">
          <Textarea name="internalNote" rows={2} placeholder="Internal coordination notes" />
        </Field>
        <Field label="Resolution summary" full hint="Required when marking resolved.">
          <Textarea name="resolutionSummary" rows={2} placeholder="Action taken and evidence held" />
        </Field>
      </Row>
      <SubmitButton>Save complaint update</SubmitButton>
    </ActionForm>
  );
}

/* ------------------------------------------------------------------ */
/* Tasks and instructions                                             */
/* ------------------------------------------------------------------ */

export function TaskCreateForm({ staff, wards, projects }: { staff: Option[]; wards: Option[]; projects: ProjectOption[] }) {
  return (
    <ActionForm action={createTaskAction} className="space-y-3">
      <Row>
        <Field label="Task title" full>
          <input className="input" name="title" required placeholder="What must be done?" />
        </Field>
        <Field label="Responsible officer">
          <select className="select" name="assigneeId" required defaultValue="">
            <option value="">Select officer</option>
            {staff.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Priority">
          <select className="select" name="priority" defaultValue="normal">
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="normal">Normal</option>
            <option value="low">Low</option>
          </select>
        </Field>
        <Field label="Ward">
          <select className="select" name="wardId" defaultValue="">
            <option value="">LGA-wide</option>
            {wards.map((ward) => (
              <option key={ward.id} value={ward.id}>
                {ward.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Due date">
          <input className="input" type="date" name="dueAt" />
        </Field>
        <Field label="Related project">
          <select className="select" name="projectId" defaultValue="">
            <option value="">None</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Department">
          <input className="input" name="department" placeholder="e.g. Works & Infrastructure" />
        </Field>
        <Field label="Required deliverables" full>
          <Textarea name="deliverables" rows={2} placeholder="Evidence required before this task can be closed" />
        </Field>
      </Row>
      <SubmitButton>
        <Plus className="size-3.5" aria-hidden /> Create and assign task
      </SubmitButton>
    </ActionForm>
  );
}

export function TaskUpdateForm({ taskId, status }: { taskId: number; status: string }) {
  const [value, setValue] = useState(status);
  return (
    <ActionForm action={updateTaskAction} className="mt-2 space-y-1.5">
      <input type="hidden" name="taskId" value={taskId} />
      <select className="select" name="status" value={value} onChange={(event) => setValue(event.target.value)} aria-label="Task status">
        {TASK_STATUSES.map((statusOption) => (
          <option key={statusOption} value={statusOption}>
            {humanize(statusOption)}
          </option>
        ))}
      </select>
      <input className="input" name="completionNote" placeholder="Completion / review note" />
      <SubmitButton size="sm" variant="secondary" className="w-full">
        Save status
      </SubmitButton>
    </ActionForm>
  );
}

export function TaskCommentForm({ taskId }: { taskId: number }) {
  return (
    <ActionForm action={addTaskCommentAction} className="mt-2 flex gap-1.5">
      <input type="hidden" name="taskId" value={taskId} />
      <input className="input" name="body" placeholder="Add a comment" aria-label="Comment" required />
      <SubmitButton size="sm" variant="secondary">
        Post
      </SubmitButton>
    </ActionForm>
  );
}

export function InstructionForm({ staff, tasks }: { staff: Option[]; tasks: { id: number; title: string }[] }) {
  return (
    <ActionForm action={issueInstructionAction} className="space-y-3">
      <Row>
        <Field label="Recipient">
          <select className="select" name="recipientId" required defaultValue="">
            <option value="">Select officer</option>
            {staff.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Deadline">
          <input className="input" type="date" name="dueAt" />
        </Field>
        <Field label="Subject" full>
          <input className="input" name="subject" required placeholder="Short instruction title" />
        </Field>
        <Field label="Required action" full>
          <Textarea name="requiredAction" required rows={3} placeholder="State precisely what the officer must do and what evidence to return" />
        </Field>
        <Field label="Linked task">
          <select className="select" name="taskId" defaultValue="">
            <option value="">None</option>
            {tasks.map((task) => (
              <option key={task.id} value={task.id}>
                {task.title}
              </option>
            ))}
          </select>
        </Field>
      </Row>
      <p className="hint">Official instructions are private. They are only visible to the issuer, recipient and the Chairman.</p>
      <SubmitButton>Issue instruction</SubmitButton>
    </ActionForm>
  );
}

export function InstructionUpdateForm({ instructionId, acknowledged }: { instructionId: number; acknowledged: boolean }) {
  return (
    <div className="mt-2 space-y-1.5">
      {!acknowledged && (
        <ActionForm action={updateInstructionAction} className="flex items-center gap-1.5">
          <input type="hidden" name="instructionId" value={instructionId} />
          <input type="hidden" name="action" value="acknowledge" />
          <SubmitButton size="sm" variant="secondary">
            Acknowledge
          </SubmitButton>
        </ActionForm>
      )}
      <ActionForm action={updateInstructionAction} className="space-y-1.5">
        <input type="hidden" name="instructionId" value={instructionId} />
        <input type="hidden" name="action" value="complete" />
        <input className="input" name="completionEvidence" placeholder="Completion evidence (recorded for review)" />
        <SubmitButton size="sm">Submit completion</SubmitButton>
      </ActionForm>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Content, meetings, correspondence, surveys                         */
/* ------------------------------------------------------------------ */

export function AnnouncementForm({ canPublish }: { canPublish: boolean }) {
  return (
    <ActionForm action={saveAnnouncementAction} className="space-y-3">
      <Row>
        <Field label="Public title" full>
          <input className="input" name="title" required placeholder="Title as it will appear publicly" />
        </Field>
        <Field label="Category">
          <select className="select" name="category" defaultValue="public_notice">
            {["public_notice", "community_update", "development", "emergency", "service_interruption", "public_meeting", "activity_report"].map((category) => (
              <option key={category} value={category}>
                {humanize(category)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Editor's summary">
          <input className="input" name="excerpt" placeholder="One sentence summary for listings" />
        </Field>
        <Field label="Public content" full hint="Appears on the public portal once approved. Avoid personal data.">
          <Textarea name="body" required rows={5} placeholder="Write the approved public message" />
        </Field>
      </Row>
      <div className="flex gap-2">
        <SubmitButton name="intent" value="draft" variant="secondary">
          Submit for approval
        </SubmitButton>
        {canPublish && (
          <SubmitButton name="intent" value="publish">
            Publish now
          </SubmitButton>
        )}
      </div>
    </ActionForm>
  );
}

export function AnnouncementStatusForm({ announcementId, status }: { announcementId: number; status: string }) {
  return (
    <ActionForm action={setAnnouncementStatusAction} className="flex flex-wrap items-center gap-1.5">
      <input type="hidden" name="announcementId" value={announcementId} />
      {status !== "published" && (
        <SubmitButton size="sm" name="status" value="published">
          Approve & publish
        </SubmitButton>
      )}
      {status === "published" && (
        <SubmitButton size="sm" variant="secondary" name="status" value="archived">
          Withdraw
        </SubmitButton>
      )}
      <SubmitButton size="sm" variant="ghost" name="status" value="draft">
        Return to drafts
      </SubmitButton>
    </ActionForm>
  );
}

export function GalleryToggleForm({ galleryItemId, isPublic }: { galleryItemId: number; isPublic: boolean }) {
  return (
    <ActionForm action={toggleGalleryItemAction}>
      <input type="hidden" name="galleryItemId" value={galleryItemId} />
      <SubmitButton size="sm" variant={isPublic ? "ghost" : "secondary"}>
        {isPublic ? "Remove from gallery" : "Approve for gallery"}
      </SubmitButton>
    </ActionForm>
  );
}

export function EventCreateForm({ wards }: { wards: Option[] }) {
  return (
    <ActionForm action={createEventAction} className="space-y-3">
      <Row>
        <Field label="Activity title" full>
          <input className="input" name="title" required placeholder="e.g. Community consultation on drainage" />
        </Field>
        <Field label="Type">
          <select className="select" name="kind" defaultValue="administrative_meeting">
            {EVENT_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {humanize(kind)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Visibility">
          <select className="select" name="visibility" defaultValue="internal">
            <option value="internal">Internal (staff only)</option>
            <option value="public">Public (approved for the portal)</option>
          </select>
        </Field>
        <Field label="Starts">
          <input className="input" type="datetime-local" name="startsAt" required defaultValue={toDateTimeLocal(new Date())} />
        </Field>
        <Field label="Ends">
          <input className="input" type="datetime-local" name="endsAt" />
        </Field>
        <Field label="Venue">
          <input className="input" name="venue" placeholder="Meeting venue" />
        </Field>
        <Field label="Ward">
          <select className="select" name="wardId" defaultValue="">
            <option value="">LGA-wide</option>
            {wards.map((ward) => (
              <option key={ward.id} value={ward.id}>
                {ward.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Description" full>
          <Textarea name="description" rows={2} placeholder="Purpose and attendance notes" />
        </Field>
      </Row>
      <SubmitButton>Schedule activity</SubmitButton>
    </ActionForm>
  );
}

export function ActionItemForm({ events, staff }: { events: { id: number; title: string }[]; staff: Option[] }) {
  return (
    <ActionForm action={createActionItemAction} className="space-y-2.5">
      <Field label="Meeting">
        <select className="select" name="eventId" required defaultValue="">
          <option value="">Select meeting</option>
          {events.map((event) => (
            <option key={event.id} value={event.id}>
              {event.title}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Action item">
        <input className="input" name="title" required placeholder="What was agreed?" />
      </Field>
      <Row>
        <Field label="Assign to">
          <select className="select" name="assigneeId" defaultValue="">
            <option value="">Record only</option>
            {staff.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Due date">
          <input className="input" type="date" name="dueAt" />
        </Field>
      </Row>
      <p className="hint">Assigning an officer converts the action item into a tracked task.</p>
      <SubmitButton size="sm" variant="secondary">
        Record action item
      </SubmitButton>
    </ActionForm>
  );
}

export function CorrespondenceForm({ staff }: { staff: Option[] }) {
  return (
    <ActionForm action={createCorrespondenceAction} className="space-y-3">
      <Row>
        <Field label="Direction">
          <select className="select" name="direction" defaultValue="incoming">
            <option value="incoming">Incoming</option>
            <option value="outgoing">Outgoing</option>
          </select>
        </Field>
        <Field label="Confidentiality">
          <select className="select" name="confidentiality" defaultValue="internal">
            <option value="internal">Internal</option>
            <option value="restricted">Restricted</option>
          </select>
        </Field>
        <Field label="Subject" full>
          <input className="input" name="subject" required placeholder="Correspondence subject" />
        </Field>
        <Field label="From office">
          <input className="input" name="fromOffice" placeholder="Originating office" />
        </Field>
        <Field label="To office">
          <input className="input" name="toOffice" placeholder="Recipient office" />
        </Field>
        <Field label="Date">
          <input className="input" type="date" name="receivedOrSentAt" defaultValue={new Date().toISOString().slice(0, 10)} />
        </Field>
        <Field label="Follow-up deadline">
          <input className="input" type="date" name="followUpDueAt" />
        </Field>
        <Field label="Responsible officer">
          <select className="select" name="officerId" defaultValue="">
            <option value="">Assign to me</option>
            {staff.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Summary" full>
          <Textarea name="summary" rows={2} placeholder="Short summary of the correspondence" />
        </Field>
      </Row>
      <SubmitButton>Register correspondence</SubmitButton>
    </ActionForm>
  );
}

export function CorrespondenceUpdateForm({ correspondenceId }: { correspondenceId: number }) {
  return (
    <ActionForm action={updateCorrespondenceAction} className="mt-2 flex flex-wrap items-end gap-1.5">
      <input type="hidden" name="correspondenceId" value={correspondenceId} />
      <select className="select max-w-[9rem]" name="status" defaultValue="actioned" aria-label="Correspondence status">
        <option value="registered">Registered</option>
        <option value="actioned">Actioned</option>
        <option value="closed">Closed</option>
      </select>
      <input className="input max-w-[14rem]" name="responseNote" placeholder="Response / action taken" />
      <SubmitButton size="sm" variant="secondary">
        Update
      </SubmitButton>
    </ActionForm>
  );
}

export function SurveyCreateForm() {
  return (
    <ActionForm action={createSurveyAction} className="space-y-3">
      <Row>
        <Field label="Survey title" full>
          <input className="input" name="title" required placeholder="e.g. Which drainage channels need attention?" />
        </Field>
        <Field label="Description" full>
          <Textarea name="description" rows={2} placeholder="Explain the purpose in plain language" />
        </Field>
        <Field label="First question">
          <input className="input" name="prompt" required placeholder="Question text" />
        </Field>
        <Field label="Answer options">
          <input className="input" name="options" required placeholder="Comma separated options" />
        </Field>
        <Field label="Closing date">
          <input className="input" type="date" name="closesAt" />
        </Field>
        <Field label="How responses will be used">
          <input className="input" name="purpose" placeholder="State the intended use" />
        </Field>
      </Row>
      <SubmitButton size="sm" variant="secondary">
        Save draft survey
      </SubmitButton>
    </ActionForm>
  );
}

export function SurveyStatusForm({ surveyId, status }: { surveyId: number; status: string }) {
  const next = status === "published" ? "closed" : "published";
  return (
    <ActionForm action={setSurveyStatusAction}>
      <input type="hidden" name="surveyId" value={surveyId} />
      <SubmitButton size="sm" name="status" value={next} variant="secondary">
        {next === "published" ? "Publish consultation" : "Close consultation"}
      </SubmitButton>
    </ActionForm>
  );
}

/* ------------------------------------------------------------------ */
/* Team and configuration                                             */
/* ------------------------------------------------------------------ */

export function StaffCreateForm({ wards }: { wards: Option[] }) {
  return (
    <ActionForm action={createStaffAction} className="space-y-3">
      <Row>
        <Field label="Full name">
          <input className="input" name="name" required placeholder="Officer's full name" />
        </Field>
        <Field label="Official email">
          <input className="input" type="email" name="email" required placeholder="name@lga.gov.ng" />
        </Field>
        <Field label="Role">
          <select className="select" name="role" required defaultValue="field_officer">
            <option value="chief_of_staff">Chief of Staff</option>
            <option value="ward_manager">Ward Manager</option>
            <option value="field_officer">Field Officer</option>
            <option value="contractor">Contractor / Supervisor</option>
            <option value="information_officer">Public Information Officer</option>
          </select>
        </Field>
        <Field label="Job title">
          <input className="input" name="title" placeholder="e.g. Field Officer — Central Ward" />
        </Field>
        <Field label="Department">
          <input className="input" name="department" placeholder="e.g. Works & Infrastructure" />
        </Field>
        <Field label="Phone">
          <input className="input" name="phone" placeholder="Official phone number" />
        </Field>
        <Field label="Assigned wards" full hint="Territory scope is enforced on the server for every request.">
          <select className="select h-24 py-1" name="wardIds" multiple>
            {wards.map((ward) => (
              <option key={ward.id} value={ward.id}>
                {ward.name}
              </option>
            ))}
          </select>
        </Field>
      </Row>
      <p className="hint">A temporary password is generated and shown once. The officer must change it after signing in.</p>
      <SubmitButton>Create staff account</SubmitButton>
    </ActionForm>
  );
}

export function StaffWardsForm({ userId, wards, selected }: { userId: number; wards: Option[]; selected: number[] }) {
  return (
    <ActionForm action={setStaffWardsAction} className="space-y-2">
      <input type="hidden" name="userId" value={userId} />
      <select className="select h-24 py-1" name="wardIds" multiple defaultValue={selected.map(String)} aria-label="Assigned wards">
        {wards.map((ward) => (
          <option key={ward.id} value={ward.id}>
            {ward.name}
          </option>
        ))}
      </select>
      <SubmitButton size="sm" variant="secondary">
        Save territory
      </SubmitButton>
    </ActionForm>
  );
}

export function StaffStatusForm({ userId, status }: { userId: number; status: string }) {
  const next = status === "active" ? "suspended" : "active";
  return (
    <ActionForm action={setStaffStatusAction} confirm={next === "suspended" ? "Suspend this account and revoke active sessions?" : "Reactivate this account?"}>
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="status" value={next} />
      <SubmitButton size="sm" variant={next === "suspended" ? "danger" : "secondary"}>
        {next === "suspended" ? "Suspend" : "Reactivate"}
      </SubmitButton>
    </ActionForm>
  );
}

export function WardCreateForm() {
  return (
    <ActionForm action={createWardAction} className="space-y-2.5">
      <Row>
        <Field label="Ward name">
          <input className="input" name="name" required placeholder="Verified ward name" />
        </Field>
        <Field label="Ward code">
          <input className="input" name="code" placeholder="WRD-07" />
        </Field>
        <Field label="Community">
          <input className="input" name="community" placeholder="Primary community" />
        </Field>
        <Field label="Publicly visible">
          <select className="select" name="isPublic" defaultValue="on">
            <option value="on">Yes — show public ward page</option>
            <option value="">No — internal only</option>
          </select>
        </Field>
        <Field label="Approximate latitude">
          <input className="input" name="lat" inputMode="decimal" placeholder="Optional" />
        </Field>
        <Field label="Approximate longitude">
          <input className="input" name="lng" inputMode="decimal" placeholder="Optional" />
        </Field>
        <Field label="Description" full>
          <Textarea name="description" rows={2} placeholder="Short verified description" />
        </Field>
      </Row>
      <p className="hint">Do not enter invented boundaries or population figures. Approximate coordinates are used for the operational map only.</p>
      <SubmitButton size="sm" variant="secondary">
        Add ward
      </SubmitButton>
    </ActionForm>
  );
}

export function BrandingForm({ branding }: { branding: Branding }) {
  return (
    <ActionForm action={saveBrandingAction} className="space-y-3">
      <Row>
        <Field label="Local Government name">
          <input className="input" name="lgaName" defaultValue={branding.lgaName} required />
        </Field>
        <Field label="State">
          <input className="input" name="stateName" defaultValue={branding.stateName} />
        </Field>
        <Field label="Council address">
          <input className="input" name="officeAddress" defaultValue={branding.officeAddress} />
        </Field>
        <Field label="Public phone">
          <input className="input" name="publicPhone" defaultValue={branding.publicPhone} />
        </Field>
        <Field label="Public email">
          <input className="input" type="email" name="publicEmail" defaultValue={branding.publicEmail} />
        </Field>
        <Field label="Office hours">
          <input className="input" name="officeHours" defaultValue={branding.officeHours} />
        </Field>
        <Field label="Portal tagline">
          <input className="input" name="siteTagline" defaultValue={branding.siteTagline} />
        </Field>
        <Field label="Hero image URL">
          <input className="input" name="heroImageUrl" defaultValue={branding.heroImageUrl} />
        </Field>
        <Field label="Hero caption" full>
          <input className="input" name="heroCaption" defaultValue={branding.heroCaption} />
        </Field>
        <Field label="Chairman name">
          <input className="input" name="chairmanName" defaultValue={branding.chairmanName} />
        </Field>
        <Field label="Chairman title">
          <input className="input" name="chairmanTitle" defaultValue={branding.chairmanTitle} />
        </Field>
        <Field label="Portrait URL">
          <input className="input" name="chairmanPortraitUrl" defaultValue={branding.chairmanPortraitUrl ?? ""} placeholder="Leave blank until an approved portrait is available" />
        </Field>
        <Field label="Public biography" full>
          <Textarea name="chairmanBio" rows={4} defaultValue={branding.chairmanBio} />
        </Field>
        <Field label="Official message" full>
          <Textarea name="chairmanMessage" rows={3} defaultValue={branding.chairmanMessage} />
        </Field>
      </Row>
      <SubmitButton>
        <Save className="size-3.5" aria-hidden /> Save institutional details
      </SubmitButton>
    </ActionForm>
  );
}

export function NotificationSettingsForm({ value }: { value: { emailEnabled?: boolean; digest?: string; escalateUrgentAfterHours?: number; escalateToChairmanHours?: number; quietHours?: string } }) {
  return (
    <ActionForm action={saveNotificationPreferencesAction} className="space-y-3">
      <Row>
        <Field label="Email notifications">
          <select className="select" name="emailEnabled" defaultValue={value.emailEnabled ? "on" : ""}>
            <option value="">In-app only (recommended)</option>
            <option value="on">Email when configured</option>
          </select>
        </Field>
        <Field label="Digest frequency">
          <select className="select" name="digest" defaultValue={value.digest ?? "daily"}>
            <option value="immediate">Immediate for urgent items</option>
            <option value="daily">Daily summary</option>
            <option value="weekly">Weekly summary</option>
          </select>
        </Field>
        <Field label="Escalate urgent issues after (hours)">
          <input className="input" type="number" min={1} max={168} name="escalateUrgentAfterHours" defaultValue={value.escalateUrgentAfterHours ?? 24} />
        </Field>
        <Field label="Escalate to Chairman after (hours)">
          <input className="input" type="number" min={1} max={336} name="escalateToChairmanHours" defaultValue={value.escalateToChairmanHours ?? 48} />
        </Field>
        <Field label="Quiet hours">
          <input className="input" name="quietHours" defaultValue={value.quietHours ?? "22:00-06:00"} />
        </Field>
      </Row>
      <p className="hint">External messaging providers are not configured in this environment. In-app notifications always work.</p>
      <SubmitButton variant="secondary">Save notification preferences</SubmitButton>
    </ActionForm>
  );
}

export function ProfileForm({ name, title, phone }: { name: string; title?: string | null; phone?: string | null }) {
  return (
    <ActionForm action={saveProfileAction} className="space-y-2.5">
      <Field label="Full name">
        <input className="input" name="name" defaultValue={name} required />
      </Field>
      <Field label="Job title">
        <input className="input" name="title" defaultValue={title ?? ""} />
      </Field>
      <Field label="Phone">
        <input className="input" name="phone" defaultValue={phone ?? ""} />
      </Field>
      <SubmitButton size="sm" variant="secondary">
        Save profile
      </SubmitButton>
    </ActionForm>
  );
}

export function ChangePasswordForm() {
  return (
    <ActionForm action={changePasswordAction} resetOnSuccess className="space-y-2.5">
      <Field label="Current password">
        <input className="input" type="password" name="currentPassword" required autoComplete="current-password" />
      </Field>
      <Field label="New password" hint="At least 10 characters.">
        <input className="input" type="password" name="newPassword" required minLength={10} autoComplete="new-password" />
      </Field>
      <Field label="Confirm new password">
        <input className="input" type="password" name="confirmPassword" required minLength={10} autoComplete="new-password" />
      </Field>
      <SubmitButton size="sm">Update password</SubmitButton>
    </ActionForm>
  );
}

export function LogoutButton() {
  return (
    <ActionForm action={logoutAction}>
      <SubmitButton variant="ghost" size="sm" className="w-full justify-start text-sand-200 hover:text-white">
        <LogOut className="size-3.5" aria-hidden /> Sign out
      </SubmitButton>
    </ActionForm>
  );
}
