import { sql } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type {
  ComplaintStatus,
  EventKind,
  IssueStatus,
  MilestoneStatus,
  Priority,
  ProjectStatus,
  ReportStatus,
  Role,
  TaskStatus,
} from "@/lib/constants";

const createdAt = timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();

/** ------------------------------------------------------------------ */
/** Identity, roles and territory scope                                 */
/** ------------------------------------------------------------------ */

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role").$type<Role>().notNull(),
    title: text("title"),
    phone: text("phone"),
    department: text("department"),
    status: text("status").$type<"active" | "suspended" | "deactivated">().default("active").notNull(),
    mustChangePassword: boolean("must_change_password").default(false).notNull(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt,
    updatedAt,
  },
  (t) => [uniqueIndex("users_email_unique").on(sql`lower(${t.email})`), index("users_role_idx").on(t.role)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt,
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const wards = pgTable(
  "wards",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    code: text("code"),
    description: text("description"),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    isPublic: boolean("is_public").default(true).notNull(),
    createdAt,
    updatedAt,
  },
  (t) => [index("wards_name_idx").on(t.name)],
);

export const communities = pgTable(
  "communities",
  {
    id: serial("id").primaryKey(),
    wardId: integer("ward_id")
      .notNull()
      .references(() => wards.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    createdAt,
  },
  (t) => [index("communities_ward_idx").on(t.wardId)],
);

/** Explicit territory assignment (a manager may hold several wards). */
export const wardAssignments = pgTable(
  "ward_assignments",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    wardId: integer("ward_id")
      .notNull()
      .references(() => wards.id, { onDelete: "cascade" }),
    createdAt,
  },
  (t) => [uniqueIndex("ward_assignment_unique").on(t.userId, t.wardId)],
);

/** ------------------------------------------------------------------ */
/** Media (private by default; public only after approval)             */
/** ------------------------------------------------------------------ */

export const media = pgTable(
  "media",
  {
    id: serial("id").primaryKey(),
    storageKey: text("storage_key").notNull().unique(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").default(0).notNull(),
    kind: text("kind").$type<"image" | "video" | "document">().default("image").notNull(),
    /** Base64 payload for the low-cost single-node deployment profile. */
    data: text("data"),
    externalUrl: text("external_url"),
    caption: text("caption"),
    altText: text("alt_text"),
    visibility: text("visibility").$type<"private" | "public">().default("private").notNull(),
    approvalStatus: text("approval_status").$type<"pending" | "approved" | "rejected">().default("pending").notNull(),
    ownerType: text("owner_type").$type<"field_report" | "project" | "gallery" | "announcement" | "complaint">(),
    ownerId: integer("owner_id"),
    capturedAt: timestamp("captured_at", { withTimezone: true }),
    uploadedById: integer("uploaded_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt,
  },
  (t) => [index("media_owner_idx").on(t.ownerType, t.ownerId), index("media_visibility_idx").on(t.visibility)],
);

/** ------------------------------------------------------------------ */
/** Development projects                                               */
/** ------------------------------------------------------------------ */

export const projects = pgTable(
  "projects",
  {
    id: serial("id").primaryKey(),
    ref: text("ref").notNull().unique(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    category: text("category").notNull(),
    description: text("description").notNull(),
    budget: numeric("budget", { precision: 14, scale: 2 }),
    publicSummary: text("public_summary"),
    wardId: integer("ward_id")
      .notNull()
      .references(() => wards.id, { onDelete: "restrict" }),
    communityId: integer("community_id").references(() => communities.id, { onDelete: "set null" }),
    location: text("location"),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    status: text("status").$type<ProjectStatus>().default("planned").notNull(),
    department: text("department"),
    managerId: integer("manager_id").references(() => users.id, { onDelete: "set null" }),
    contractorId: integer("contractor_id").references(() => users.id, { onDelete: "set null" }),
    startDate: timestamp("start_date", { withTimezone: true }),
    plannedEndDate: timestamp("planned_end_date", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    isPublic: boolean("is_public").default(false).notNull(),
    budgetIsPublic: boolean("budget_is_public").default(false).notNull(),
    coverMediaId: integer("cover_media_id").references(() => media.id, { onDelete: "set null" }),
    verifiedBy: integer("verified_by").references(() => users.id, { onDelete: "set null" }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt,
    updatedAt,
  },
  (t) => [index("projects_ward_idx").on(t.wardId), index("projects_status_idx").on(t.status)],
);

/** Contractor / supervisor project scope. Contractors only see rows here. */
export const projectAssignments = pgTable(
  "project_assignments",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleOnProject: text("role_on_project").$type<"supervisor" | "contractor" | "inspector">().default("contractor").notNull(),
    createdAt,
  },
  (t) => [uniqueIndex("project_assignment_unique").on(t.projectId, t.userId)],
);

export const projectMilestones = pgTable(
  "project_milestones",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    position: integer("position").default(0).notNull(),
    plannedStart: timestamp("planned_start", { withTimezone: true }),
    plannedEnd: timestamp("planned_end", { withTimezone: true }),
    responsibleParty: text("responsible_party"),
    deliverables: text("deliverables"),
    evidenceRequirement: text("evidence_requirement"),
    status: text("status").$type<MilestoneStatus>().default("planned").notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: integer("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewComment: text("review_comment"),
    createdAt,
    updatedAt,
  },
  (t) => [index("milestones_project_idx").on(t.projectId)],
);

/** Chronological project timeline (progress submissions, reviews, obstacles). */
export const projectUpdates = pgTable(
  "project_updates",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    milestoneId: integer("milestone_id").references(() => projectMilestones.id, { onDelete: "set null" }),
    authorId: integer("author_id").references(() => users.id, { onDelete: "set null" }),
    kind: text("kind")
      .$type<"commencement" | "progress" | "inspection" | "milestone_review" | "obstacle" | "corrective_action" | "completion" | "note">()
      .default("progress")
      .notNull(),
    title: text("title").notNull(),
    body: text("body"),
    isPublic: boolean("is_public").default(false).notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt,
  },
  (t) => [index("project_updates_project_idx").on(t.projectId)],
);

export const projectInspections = pgTable(
  "project_inspections",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    milestoneId: integer("milestone_id").references(() => projectMilestones.id, { onDelete: "set null" }),
    inspectorId: integer("inspector_id").references(() => users.id, { onDelete: "set null" }),
    visitedAt: timestamp("visited_at", { withTimezone: true }).notNull(),
    checklist: jsonb("checklist").$type<{ item: string; passed: boolean; note?: string }[]>(),
    findings: text("findings"),
    outcome: text("outcome").$type<"pass" | "corrections_required" | "fail">().default("pass").notNull(),
    followUpAt: timestamp("follow_up_at", { withTimezone: true }),
    createdAt,
  },
  (t) => [index("inspections_project_idx").on(t.projectId)],
);

export const projectIssues = pgTable(
  "project_issues",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id").references(() => projects.id, { onDelete: "cascade" }),
    milestoneId: integer("milestone_id").references(() => projectMilestones.id, { onDelete: "set null" }),
    wardId: integer("ward_id").references(() => wards.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    severity: text("severity").$type<Priority>().default("normal").notNull(),
    status: text("status").$type<IssueStatus>().default("open").notNull(),
    assigneeId: integer("assignee_id").references(() => users.id, { onDelete: "set null" }),
    resolutionDeadline: timestamp("resolution_deadline", { withTimezone: true }),
    resolutionNote: text("resolution_note"),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    reportedBy: integer("reported_by").references(() => users.id, { onDelete: "set null" }),
    createdAt,
    updatedAt,
  },
  (t) => [index("issues_project_idx").on(t.projectId), index("issues_status_idx").on(t.status)],
);

/** ------------------------------------------------------------------ */
/** Field reports and evidence                                         */
/** ------------------------------------------------------------------ */

export const fieldReports = pgTable(
  "field_reports",
  {
    id: serial("id").primaryKey(),
    ref: text("ref").notNull().unique(),
    clientUuid: text("client_uuid").notNull().unique(),
    category: text("category").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    wardId: integer("ward_id")
      .notNull()
      .references(() => wards.id, { onDelete: "restrict" }),
    communityId: integer("community_id").references(() => communities.id, { onDelete: "set null" }),
    projectId: integer("project_id").references(() => projects.id, { onDelete: "set null" }),
    milestoneId: integer("milestone_id").references(() => projectMilestones.id, { onDelete: "set null" }),
    submittedById: integer("submitted_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    eventAt: timestamp("event_at", { withTimezone: true }).notNull(),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    accuracyM: doublePrecision("accuracy_m"),
    priority: text("priority").$type<Priority>().default("normal").notNull(),
    status: text("status").$type<ReportStatus>().default("submitted").notNull(),
    recommendedAction: text("recommended_action"),
    reviewerId: integer("reviewer_id").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewComment: text("review_comment"),
    mediaNote: text("media_note"),
    syncedAt: timestamp("synced_at", { withTimezone: true }),
    createdAt,
    updatedAt,
  },
  (t) => [index("reports_status_idx").on(t.status), index("reports_ward_idx").on(t.wardId), index("reports_author_idx").on(t.submittedById)],
);

export const reportReviews = pgTable(
  "report_reviews",
  {
    id: serial("id").primaryKey(),
    reportId: integer("report_id")
      .notNull()
      .references(() => fieldReports.id, { onDelete: "cascade" }),
    reviewerId: integer("reviewer_id").references(() => users.id, { onDelete: "set null" }),
    decision: text("decision").$type<"approved" | "rejected" | "returned" | "under_review" | "escalated">().notNull(),
    comment: text("comment"),
    createdAt,
  },
  (t) => [index("report_reviews_report_idx").on(t.reportId)],
);

/** ------------------------------------------------------------------ */
/** Citizen service desk                                               */
/** ------------------------------------------------------------------ */

export const complaints = pgTable(
  "complaints",
  {
    id: serial("id").primaryKey(),
    ref: text("ref").notNull().unique(),
    trackingToken: text("tracking_token").notNull().unique(),
    category: text("category").notNull(),
    wardId: integer("ward_id").references(() => wards.id, { onDelete: "set null" }),
    community: text("community"),
    locationNote: text("location_note"),
    description: text("description").notNull(),
    contactName: text("contact_name"),
    contactChannel: text("contact_channel").$type<"none" | "phone" | "email" | "sms">().default("none").notNull(),
    contactValue: text("contact_value"),
    consentToPublish: boolean("consent_to_publish").default(false).notNull(),
    status: text("status").$type<ComplaintStatus>().default("received").notNull(),
    priority: text("priority").$type<Priority>().default("normal").notNull(),
    assignedTo: integer("assigned_to").references(() => users.id, { onDelete: "set null" }),
    responseDueAt: timestamp("response_due_at", { withTimezone: true }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    resolutionSummary: text("resolution_summary"),
    isEscalated: boolean("is_escalated").default(false).notNull(),
    source: text("source").default("public_portal").notNull(),
    createdAt,
    updatedAt,
  },
  (t) => [index("complaints_status_idx").on(t.status), index("complaints_ward_idx").on(t.wardId)],
);

export const complaintUpdates = pgTable(
  "complaint_updates",
  {
    id: serial("id").primaryKey(),
    complaintId: integer("complaint_id")
      .notNull()
      .references(() => complaints.id, { onDelete: "cascade" }),
    authorId: integer("author_id").references(() => users.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    isPublic: boolean("is_public").default(false).notNull(),
    statusChange: text("status_change").$type<ComplaintStatus>(),
    createdAt,
  },
  (t) => [index("complaint_updates_complaint_idx").on(t.complaintId)],
);

/** ------------------------------------------------------------------ */
/** Administrative accountability                                      */
/** ------------------------------------------------------------------ */

export const tasks = pgTable(
  "tasks",
  {
    id: serial("id").primaryKey(),
    ref: text("ref").notNull().unique(),
    title: text("title").notNull(),
    description: text("description"),
    status: text("status").$type<TaskStatus>().default("not_started").notNull(),
    priority: text("priority").$type<Priority>().default("normal").notNull(),
    assigneeId: integer("assignee_id").references(() => users.id, { onDelete: "set null" }),
    wardId: integer("ward_id").references(() => wards.id, { onDelete: "set null" }),
    projectId: integer("project_id").references(() => projects.id, { onDelete: "set null" }),
    department: text("department"),
    dueAt: timestamp("due_at", { withTimezone: true }),
    deliverables: text("deliverables"),
    completionNote: text("completion_note"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    reviewerId: integer("reviewer_id").references(() => users.id, { onDelete: "set null" }),
    reviewComment: text("review_comment"),
    createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt,
    updatedAt,
  },
  (t) => [index("tasks_assignee_idx").on(t.assigneeId), index("tasks_status_idx").on(t.status), index("tasks_due_idx").on(t.dueAt)],
);

export const taskComments = pgTable(
  "task_comments",
  {
    id: serial("id").primaryKey(),
    taskId: integer("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    authorId: integer("author_id").references(() => users.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt,
  },
  (t) => [index("task_comments_task_idx").on(t.taskId)],
);

export const instructions = pgTable(
  "instructions",
  {
    id: serial("id").primaryKey(),
    ref: text("ref").notNull().unique(),
    issuedById: integer("issued_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    recipientId: integer("recipient_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    subject: text("subject").notNull(),
    requiredAction: text("required_action").notNull(),
    taskId: integer("task_id").references(() => tasks.id, { onDelete: "set null" }),
    dueAt: timestamp("due_at", { withTimezone: true }),
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    completionEvidence: text("completion_evidence"),
    reviewStatus: text("review_status").$type<"pending" | "acknowledged" | "in_progress" | "completed" | "overdue">().default("pending").notNull(),
    createdAt,
    updatedAt,
  },
  (t) => [index("instructions_recipient_idx").on(t.recipientId)],
);

export const correspondence = pgTable(
  "correspondence",
  {
    id: serial("id").primaryKey(),
    ref: text("ref").notNull().unique(),
    direction: text("direction").$type<"incoming" | "outgoing">().notNull(),
    subject: text("subject").notNull(),
    fromOffice: text("from_office"),
    toOffice: text("to_office"),
    receivedOrSentAt: timestamp("received_or_sent_at", { withTimezone: true }).notNull(),
    officerId: integer("officer_id").references(() => users.id, { onDelete: "set null" }),
    followUpDueAt: timestamp("follow_up_due_at", { withTimezone: true }),
    status: text("status").$type<"registered" | "actioned" | "closed">().default("registered").notNull(),
    confidentiality: text("confidentiality").$type<"internal" | "restricted">().default("internal").notNull(),
    summary: text("summary"),
    responseNote: text("response_note"),
    createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt,
    updatedAt,
  },
  (t) => [index("correspondence_status_idx").on(t.status)],
);

export const documents = pgTable(
  "documents",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    correspondenceId: integer("correspondence_id").references(() => correspondence.id, { onDelete: "cascade" }),
    projectId: integer("project_id").references(() => projects.id, { onDelete: "cascade" }),
    mediaId: integer("media_id").references(() => media.id, { onDelete: "set null" }),
    access: text("access").$type<"private" | "restricted">().default("private").notNull(),
    uploadedBy: integer("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    createdAt,
  },
  (t) => [index("documents_project_idx").on(t.projectId)],
);

/** ------------------------------------------------------------------ */
/** Meetings, public information, participation                        */
/** ------------------------------------------------------------------ */

export const events = pgTable(
  "events",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    kind: text("kind").$type<EventKind>().notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    venue: text("venue"),
    wardId: integer("ward_id").references(() => wards.id, { onDelete: "set null" }),
    organizerId: integer("organizer_id").references(() => users.id, { onDelete: "set null" }),
    visibility: text("visibility").$type<"public" | "internal">().default("internal").notNull(),
    notes: text("notes"),
    createdAt,
    updatedAt,
  },
  (t) => [index("events_start_idx").on(t.startsAt)],
);

export const eventActionItems = pgTable(
  "event_action_items",
  {
    id: serial("id").primaryKey(),
    eventId: integer("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    assigneeId: integer("assignee_id").references(() => users.id, { onDelete: "set null" }),
    dueAt: timestamp("due_at", { withTimezone: true }),
    status: text("status").$type<"open" | "done">().default("open").notNull(),
    taskId: integer("task_id").references(() => tasks.id, { onDelete: "set null" }),
    createdAt,
  },
  (t) => [index("event_action_items_event_idx").on(t.eventId)],
);

export const announcements = pgTable(
  "announcements",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    category: text("category").notNull(),
    excerpt: text("excerpt"),
    body: text("body").notNull(),
    status: text("status").$type<"draft" | "pending_review" | "published" | "archived">().default("draft").notNull(),
    featured: boolean("featured").default(false).notNull(),
    publishAt: timestamp("publish_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    coverMediaId: integer("cover_media_id").references(() => media.id, { onDelete: "set null" }),
    authorId: integer("author_id").references(() => users.id, { onDelete: "set null" }),
    approvedById: integer("approved_by_id").references(() => users.id, { onDelete: "set null" }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt,
    updatedAt,
  },
  (t) => [index("announcements_status_idx").on(t.status)],
);

export const galleryItems = pgTable(
  "gallery_items",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    caption: text("caption"),
    category: text("category"),
    wardId: integer("ward_id").references(() => wards.id, { onDelete: "set null" }),
    projectId: integer("project_id").references(() => projects.id, { onDelete: "set null" }),
    eventId: integer("event_id").references(() => events.id, { onDelete: "set null" }),
    mediaId: integer("media_id").references(() => media.id, { onDelete: "set null" }),
    imageUrl: text("image_url"),
    capturedAt: timestamp("captured_at", { withTimezone: true }),
    isPublic: boolean("is_public").default(false).notNull(),
    approvedById: integer("approved_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt,
  },
  (t) => [index("gallery_public_idx").on(t.isPublic)],
);

export const publicPriorities = pgTable("public_priorities", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  icon: text("icon").default("compass").notNull(),
  position: integer("position").default(0).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt,
});

export const surveys = pgTable("surveys", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  purpose: text("purpose"),
  opensAt: timestamp("opens_at", { withTimezone: true }),
  closesAt: timestamp("closes_at", { withTimezone: true }),
  status: text("status").$type<"draft" | "published" | "closed">().default("draft").notNull(),
  anonymous: boolean("anonymous").default(true).notNull(),
  wardId: integer("ward_id").references(() => wards.id, { onDelete: "set null" }),
  createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt,
  updatedAt,
});

export const surveyQuestions = pgTable(
  "survey_questions",
  {
    id: serial("id").primaryKey(),
    surveyId: integer("survey_id")
      .notNull()
      .references(() => surveys.id, { onDelete: "cascade" }),
    prompt: text("prompt").notNull(),
    type: text("type").$type<"single" | "multiple" | "text">().notNull(),
    options: jsonb("options").$type<string[]>(),
    position: integer("position").default(0).notNull(),
    required: boolean("required").default(false).notNull(),
  },
  (t) => [index("survey_questions_survey_idx").on(t.surveyId)],
);

export const surveyResponses = pgTable(
  "survey_responses",
  {
    id: serial("id").primaryKey(),
    surveyId: integer("survey_id")
      .notNull()
      .references(() => surveys.id, { onDelete: "cascade" }),
    wardId: integer("ward_id").references(() => wards.id, { onDelete: "set null" }),
    answers: jsonb("answers").$type<Record<string, string | string[]>>().notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("survey_responses_survey_idx").on(t.surveyId)],
);

/** ------------------------------------------------------------------ */
/** Notifications, audit and configuration                             */
/** ------------------------------------------------------------------ */

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body"),
    kind: text("kind").$type<"assignment" | "review" | "rejection" | "milestone" | "urgent" | "overdue" | "escalation" | "inspection" | "meeting" | "instruction" | "system">().default("system").notNull(),
    link: text("link"),
    isRead: boolean("is_read").default(false).notNull(),
    dedupeKey: text("dedupe_key"),
    createdAt,
  },
  (t) => [index("notifications_user_idx").on(t.userId), uniqueIndex("notifications_dedupe_unique").on(t.userId, t.dedupeKey)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    actorId: integer("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorLabel: text("actor_label"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    context: jsonb("context").$type<Record<string, unknown>>(),
    ip: text("ip"),
    createdAt,
  },
  (t) => [index("audit_created_idx").on(t.createdAt), index("audit_action_idx").on(t.action)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedAt,
});

export const rateLimits = pgTable(
  "rate_limits",
  {
    id: serial("id").primaryKey(),
    bucket: text("bucket").notNull(),
    identifier: text("identifier").notNull(),
    count: integer("count").default(0).notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("rate_limits_unique").on(t.bucket, t.identifier)],
);

export const demoState = pgTable("demo_state", {
  id: serial("id").primaryKey(),
  seededAt: timestamp("seeded_at", { withTimezone: true }).defaultNow().notNull(),
  note: text("note"),
});
