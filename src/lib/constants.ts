/**
 * Shared, framework-free vocabulary for Cevil.
 * Kept separate from the Drizzle schema so client components can import
 * status labels without pulling database code into the browser bundle.
 */

export type Role =
  | "chairman"
  | "chief_of_staff"
  | "ward_manager"
  | "field_officer"
  | "contractor"
  | "information_officer";

export const ROLES: { value: Role; label: string; summary: string }[] = [
  { value: "chairman", label: "Chairman", summary: "Super administrator. Whole-LGA visibility and approvals." },
  { value: "chief_of_staff", label: "Chief of Staff", summary: "Coordinates administration, tasks and follow-up." },
  { value: "ward_manager", label: "Ward Manager", summary: "Territory-scoped oversight of wards and field staff." },
  { value: "field_officer", label: "Field Officer", summary: "Mobile field reporting and site inspection." },
  { value: "contractor", label: "Contractor / Supervisor", summary: "Progress updates on assigned projects only." },
  { value: "information_officer", label: "Public Information Officer", summary: "Drafts and publishes approved public content." },
];

export const ROLE_LABEL: Record<Role, string> = {
  chairman: "Chairman",
  chief_of_staff: "Chief of Staff",
  ward_manager: "Ward Manager",
  field_officer: "Field Officer",
  contractor: "Contractor",
  information_officer: "Information Officer",
};

export const PROJECT_STATUSES = [
  "planned",
  "in_progress",
  "awaiting_inspection",
  "delayed",
  "blocked",
  "completed",
  "cancelled",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const MILESTONE_STATUSES = [
  "planned",
  "in_progress",
  "awaiting_inspection",
  "approved",
  "delayed",
  "blocked",
  "completed",
  "cancelled",
] as const;
export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number];

export const REPORT_STATUSES = ["draft", "submitted", "under_review", "approved", "rejected", "returned"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const COMPLAINT_STATUSES = [
  "received",
  "under_review",
  "assigned",
  "in_progress",
  "awaiting_verification",
  "resolved",
  "closed",
  "reopened",
] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const TASK_STATUSES = ["not_started", "in_progress", "awaiting_review", "completed", "blocked", "overdue"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const ISSUE_STATUSES = ["open", "acknowledged", "in_progress", "resolved", "closed"] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export const EVENT_KINDS = [
  "administrative_meeting",
  "project_inspection",
  "community_engagement",
  "public_consultation",
  "official_visit",
  "public_event",
  "reporting_deadline",
] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export const ANNOUNCEMENT_CATEGORIES = [
  "public_notice",
  "community_update",
  "development",
  "emergency",
  "service_interruption",
  "public_meeting",
  "activity_report",
] as const;

export const REPORT_CATEGORIES = [
  "routine_inspection",
  "road_damage",
  "borehole_malfunction",
  "school_facility",
  "health_facility",
  "waste_disposal",
  "milestone_update",
  "community_engagement",
  "infrastructure_concern",
] as const;

export const COMPLAINT_CATEGORIES = [
  "damaged_road",
  "broken_borehole",
  "waste_disposal",
  "drainage",
  "public_facility",
  "school_infrastructure",
  "environment",
  "accessibility",
  "other",
] as const;

export const PROJECT_CATEGORIES = [
  "roads_and_drainage",
  "water_supply",
  "education",
  "primary_healthcare",
  "waste_management",
  "public_infrastructure",
  "community_facilities",
  "environmental_improvement",
  "other",
] as const;

export const HUMAN: Record<string, string> = {
  // roles
  chairman: "Chairman",
  chief_of_staff: "Chief of Staff",
  ward_manager: "Ward Manager",
  field_officer: "Field Officer",
  contractor: "Contractor",
  information_officer: "Information Officer",
  // project + milestone status
  planned: "Planned",
  in_progress: "In Progress",
  awaiting_inspection: "Awaiting Inspection",
  approved: "Approved",
  delayed: "Delayed",
  blocked: "Blocked",
  completed: "Completed",
  cancelled: "Cancelled",
  // reports
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under Review",
  rejected: "Rejected",
  returned: "Returned for Correction",
  // complaints
  received: "Received",
  assigned: "Assigned",
  awaiting_verification: "Awaiting Verification",
  resolved: "Resolved",
  closed: "Closed",
  reopened: "Reopened",
  // tasks
  not_started: "Not Started",
  overdue: "Overdue",
  // priorities
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
  // issues
  open: "Open",
  acknowledged: "Acknowledged",
  // categories
  routine_inspection: "Routine site inspection",
  road_damage: "Road damage",
  borehole_malfunction: "Borehole malfunction",
  school_facility: "School facility inspection",
  health_facility: "Healthcare facility observation",
  waste_disposal: "Waste disposal problem",
  milestone_update: "Project milestone update",
  community_engagement: "Community engagement activity",
  infrastructure_concern: "General infrastructure concern",
  damaged_road: "Damaged road",
  broken_borehole: "Broken borehole / water point",
  drainage: "Drainage problem",
  public_facility: "Damaged public facility",
  school_infrastructure: "School infrastructure",
  environment: "Environmental issue",
  accessibility: "Accessibility problem",
  other: "Other",
  roads_and_drainage: "Roads & drainage",
  water_supply: "Water supply & boreholes",
  education: "Education",
  primary_healthcare: "Primary healthcare",
  waste_management: "Waste management",
  public_infrastructure: "Public infrastructure",
  community_facilities: "Community facilities",
  environmental_improvement: "Environmental improvement",
  // events
  administrative_meeting: "Administrative meeting",
  project_inspection: "Project inspection",
  public_consultation: "Public consultation",
  official_visit: "Official visit",
  public_event: "Public event",
  reporting_deadline: "Reporting deadline",
  // announcements
  public_notice: "Public notice",
  community_update: "Community update",
  development: "Development",
  emergency: "Emergency notice",
  service_interruption: "Service interruption",
  public_meeting: "Public meeting",
  activity_report: "Activity report",
};

export function humanize(value?: string | null): string {
  if (!value) return "—";
  return HUMAN[value] ?? value.replaceAll("_", " ").replace(/^\w/, (c) => c.toUpperCase());
}

export const NIGERIA_LGA_PLACEHOLDER = "Demo Local Government Area";
