import { and, desc, eq, gte, lte, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { complaints, fieldReports, projects, tasks, wards } from "@/db/schema";
import { audit, getCurrentUser } from "@/lib/auth";
import { hasLgaWideScope, roleCan } from "@/lib/rbac";
import { toCsv } from "@/lib/utils";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorised", { status: 401 });
  if (!roleCan(user.role, "analytics.view")) return new Response("Forbidden", { status: 403 });

  const url = new URL(request.url);
  const type = url.searchParams.get("type") ?? "projects";
  const from = url.searchParams.get("from") ? new Date(String(url.searchParams.get("from"))) : new Date(Date.now() - 90 * 86_400_000);
  const to = url.searchParams.get("to") ? new Date(String(url.searchParams.get("to"))) : new Date();
  const wardId = url.searchParams.get("ward") ? Number(url.searchParams.get("ward")) : null;
  const wardScope: SQL[] = [];
  if (!hasLgaWideScope(user.role)) {
    if (user.wardIds.length === 0) return new Response("No rows available for your scope", { status: 403 });
    wardScope.push(...user.wardIds.map((id) => eq(wards.id, id)));
  }

  let rows: Record<string, unknown>[] = [];
  let filename = "cevil-export.csv";

  if (type === "projects") {
    const data = await db
      .select({
        reference: projects.ref,
        title: projects.title,
        ward: wards.name,
        status: projects.status,
        category: projects.category,
        planned_end: projects.plannedEndDate,
        public: projects.isPublic,
        verified_at: projects.verifiedAt,
      })
      .from(projects)
      .leftJoin(wards, eq(wards.id, projects.wardId))
      .where(and(...wardScope, wardId ? eq(projects.wardId, wardId) : undefined))
      .orderBy(desc(projects.updatedAt));
    rows = data;
    filename = "cevil-projects.csv";
  } else if (type === "field-reports") {
    const data = await db
      .select({
        reference: fieldReports.ref,
        title: fieldReports.title,
        category: fieldReports.category,
        ward: wards.name,
        status: fieldReports.status,
        priority: fieldReports.priority,
        event_at: fieldReports.eventAt,
        synced_at: fieldReports.syncedAt,
      })
      .from(fieldReports)
      .leftJoin(wards, eq(wards.id, fieldReports.wardId))
      .where(and(...wardScope, gte(fieldReports.createdAt, from), lte(fieldReports.createdAt, to)))
      .orderBy(desc(fieldReports.createdAt));
    rows = data;
    filename = "cevil-field-reports.csv";
  } else if (type === "complaints") {
    const data = await db
      .select({
        reference: complaints.ref,
        category: complaints.category,
        ward: wards.name,
        status: complaints.status,
        priority: complaints.priority,
        received: complaints.createdAt,
        resolved: complaints.resolvedAt,
      })
      .from(complaints)
      .leftJoin(wards, eq(wards.id, complaints.wardId))
      .where(and(...wardScope, gte(complaints.createdAt, from), lte(complaints.createdAt, to)))
      .orderBy(desc(complaints.createdAt));
    rows = data;
    filename = "cevil-complaints.csv";
  } else if (type === "tasks") {
    const data = await db
      .select({
        reference: tasks.ref,
        title: tasks.title,
        status: tasks.status,
        priority: tasks.priority,
        department: tasks.department,
        due: tasks.dueAt,
        completed: tasks.completedAt,
      })
      .from(tasks)
      .where(and(...wardScope, gte(tasks.createdAt, from), lte(tasks.createdAt, to)))
      .orderBy(desc(tasks.createdAt));
    rows = data;
    filename = "cevil-tasks.csv";
  } else {
    return new Response("Unknown export type", { status: 400 });
  }

  await audit(user, "export.csv", type, null, { from: from.toISOString(), to: to.toISOString(), rows: rows.length });
  const csv = toCsv(rows);
  return new Response(`\uFEFF${csv}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}
