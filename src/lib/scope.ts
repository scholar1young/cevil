import "server-only";
import { eq, inArray, or, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { projectAssignments, projects } from "@/db/schema";
import type { SessionUser } from "@/lib/auth";
import { hasLgaWideScope, roleCan } from "@/lib/rbac";

const NONE = sql`1 = 0`;

/** Ward-level visibility enforced in SQL, not in the UI. */
export function wardVisibility(user: SessionUser, wardColumn: AnyColumn): SQL | undefined {
  if (hasLgaWideScope(user.role)) return undefined;
  if (user.wardIds.length === 0) return NONE;
  return inArray(wardColumn, user.wardIds) as SQL;
}

export function canAccessWard(user: SessionUser, wardId: number | null | undefined) {
  if (hasLgaWideScope(user.role)) return true;
  if (!wardId) return false;
  return user.wardIds.includes(wardId);
}

/**
 * Project visibility:
 *  - Chairman / Chief of Staff / Information Officer: LGA-wide
 *  - Ward managers & field officers: projects in assigned wards
 *  - Contractors: only explicitly assigned projects
 */
export async function visibleProjectIds(user: SessionUser): Promise<number[] | null> {
  if (hasLgaWideScope(user.role)) return null;
  if (user.role === "contractor") {
    const rows = await db
      .select({ id: projects.id })
      .from(projects)
      .leftJoin(projectAssignments, eq(projectAssignments.projectId, projects.id))
      .where(or(eq(projects.contractorId, user.id), eq(projectAssignments.userId, user.id)));
    return [...new Set(rows.map((row) => row.id))];
  }
  if (user.wardIds.length === 0) return [];
  const rows = await db.select({ id: projects.id }).from(projects).where(inArray(projects.wardId, user.wardIds));
  return rows.map((row) => row.id);
}

export async function projectVisibility(user: SessionUser): Promise<SQL | undefined> {
  const ids = await visibleProjectIds(user);
  if (ids === null) return undefined;
  if (ids.length === 0) return NONE;
  return inArray(projects.id, ids) as SQL;
}

export async function canAccessProject(user: SessionUser, projectId: number) {
  const ids = await visibleProjectIds(user);
  return ids === null || ids.includes(projectId);
}

export async function assertProjectAccess(user: SessionUser, projectId: number) {
  if (!(await canAccessProject(user, projectId))) {
    throw new Error("You do not have access to this project.");
  }
}

export function assigneeOrWardScope(user: SessionUser, assigneeColumn: AnyColumn, wardColumn: AnyColumn): SQL | undefined {
  if (hasLgaWideScope(user.role)) return undefined;
  const own = eq(assigneeColumn, user.id);
  if (user.wardIds.length === 0) return own as SQL;
  return or(own, inArray(wardColumn, user.wardIds)) as SQL;
}
/**
 * Checks whether a user can access a specific field report.
 *
 * LGA-wide roles: all reports.
 * Ward managers: reports in assigned wards.
 * Field officers: reports in assigned wards or their own reports.
 * Contractors: reports linked to explicitly assigned projects.
 */
export async function canAccessFieldReport(
  user: SessionUser,
  report: {
    id: number;
    wardId: number;
    submittedById: number;
    projectId: number | null;
  },
) {
  if (!roleCan(user.role, "reports.view")) {
  return false;
}
  if (hasLgaWideScope(user.role)) {
    return true;
  }

  if (user.role === "contractor") {
    if (!report.projectId) return false;

    return canAccessProject(user, report.projectId);
  }

  if (user.role === "field_officer") {
    return (
      report.submittedById === user.id ||
      canAccessWard(user, report.wardId)
    );
  }

  return canAccessWard(user, report.wardId);
}