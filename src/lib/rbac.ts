import type { Role } from "./constants";

export const PERMISSIONS = [
  "dashboard.view",
  "projects.view",
  "projects.create",
  "projects.edit",
  "projects.publish",
  "projects.verify",
  "milestones.review",
  "inspections.create",
  "issues.create",
  "issues.manage",
  "reports.view",
  "reports.create",
  "reports.review",
  "complaints.view",
  "complaints.manage",
  "complaints.escalate",
  "tasks.view",
  "tasks.create",
  "tasks.review",
  "instructions.issue",
  "instructions.acknowledge",
  "correspondence.manage",
  "calendar.view",
  "calendar.manage",
  "announcements.draft",
  "announcements.publish",
  "gallery.manage",
  "surveys.manage",
  "wards.manage",
  "team.manage",
  "analytics.view",
  "audit.view",
  "settings.manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL: Permission[] = [...PERMISSIONS];

const FIELD_OFFICER: Permission[] = [
  "dashboard.view",
  "projects.view",
  "reports.view",
  "reports.create",
  "inspections.create",
  "issues.create",
  "tasks.view",
  "instructions.acknowledge",
  "calendar.view",
];

const WARD_MANAGER: Permission[] = [
  "dashboard.view",
  "projects.view",
  "projects.create",
  "projects.edit",
  "milestones.review",
  "inspections.create",
  "issues.create",
  "issues.manage",
  "reports.view",
  "reports.create",
  "reports.review",
  "complaints.view",
  "complaints.manage",
  "complaints.escalate",
  "tasks.view",
  "tasks.create",
  "tasks.review",
  "instructions.acknowledge",
  "correspondence.manage",
  "calendar.view",
  "calendar.manage",
  "announcements.draft",
  "gallery.manage",
  "analytics.view",
];

const CHIEF_OF_STAFF: Permission[] = [
  "dashboard.view",
  "projects.view",
  "projects.create",
  "projects.edit",
  "projects.verify",
  "milestones.review",
  "inspections.create",
  "issues.create",
  "issues.manage",
  "reports.view",
  "reports.review",
  "complaints.view",
  "complaints.manage",
  "complaints.escalate",
  "tasks.view",
  "tasks.create",
  "tasks.review",
  "instructions.issue",
  "instructions.acknowledge",
  "correspondence.manage",
  "calendar.view",
  "calendar.manage",
  "announcements.draft",
  "gallery.manage",
  "surveys.manage",
  "analytics.view",
  "settings.manage",
];

const CONTRACTOR: Permission[] = ["projects.view", "reports.view", "instructions.acknowledge", "calendar.view"];

const INFORMATION_OFFICER: Permission[] = [
  "dashboard.view",
  "projects.view",
  "announcements.draft",
  "announcements.publish",
  "gallery.manage",
  "surveys.manage",
  "calendar.view",
  "calendar.manage",
  "analytics.view",
];

/**
 * Server-enforced permission map. Never trust a role sent from the client.
 * `projects.view` is additionally narrowed by scope in `auth.ts`.
 */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  chairman: ALL,
  chief_of_staff: CHIEF_OF_STAFF,
  ward_manager: WARD_MANAGER,
  field_officer: FIELD_OFFICER,
  contractor: CONTRACTOR,
  information_officer: INFORMATION_OFFICER,
};

export function permissionsFor(role: Role): Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export function roleCan(role: Role, permission: Permission) {
  return permissionsFor(role).includes(permission);
}

/** Wards a role can read without an explicit assignment. */
export function hasLgaWideScope(role: Role) {
  return role === "chairman" || role === "chief_of_staff" || role === "information_officer";
}

export type NavItem = { href: string; label: string; icon: string; permission: Permission; badgeKey?: string };

export const APP_NAV: NavItem[] = [
  { href: "/app/dashboard", label: "Command Overview", icon: "layout-dashboard", permission: "dashboard.view" },
  { href: "/app/projects", label: "Development Projects", icon: "building", permission: "projects.view" },
  { href: "/app/field-reports", label: "Field Reports", icon: "clipboard-list", permission: "reports.view" },
  { href: "/app/inspections", label: "Inspections", icon: "search-check", permission: "inspections.create" },
  { href: "/app/issues", label: "Issues & Escalations", icon: "triangle-alert", permission: "issues.create" },
  { href: "/app/complaints", label: "Citizen Complaints", icon: "messages-square", permission: "complaints.view" },
  { href: "/app/tasks", label: "Tasks & Follow-up", icon: "list-checks", permission: "tasks.view" },
  { href: "/app/instructions", label: "Official Instructions", icon: "badge-check", permission: "instructions.acknowledge" },
  { href: "/app/correspondence", label: "Correspondence", icon: "folder-open", permission: "correspondence.manage" },
  { href: "/app/calendar", label: "Meetings & Events", icon: "calendar-days", permission: "calendar.view" },
  { href: "/app/announcements", label: "Public Information", icon: "megaphone", permission: "announcements.draft" },
  { href: "/app/wards", label: "Wards & Communities", icon: "map", permission: "dashboard.view" },
  { href: "/app/reports", label: "Reports & Analytics", icon: "chart-no-axes-column", permission: "analytics.view" },
  { href: "/app/team", label: "Team & Access", icon: "users", permission: "team.manage" },
  { href: "/app/audit-logs", label: "Audit Trail", icon: "shield-check", permission: "audit.view" },
];
