import Link from "next/link";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { complaints, fieldReports, projects, users, wardAssignments, wards } from "@/db/schema";
import { can, guardPage } from "@/lib/auth";
import { hasLgaWideScope } from "@/lib/rbac";
import { PageHeader } from "@/components/ui";
import { WardCreateForm } from "@/components/forms";
import { Modal } from "@/components/interactive";

export const dynamic = "force-dynamic";
export const metadata = { title: "Wards and communities" };

export default async function WardsAdminPage() {
  const user = await guardPage("dashboard.view");
  const rows = await db
    .select({
      id: wards.id,
      name: wards.name,
      slug: wards.slug,
      code: wards.code,
      isPublic: wards.isPublic,
      description: wards.description,
      projectCount: sql<number>`count(distinct ${projects.id})::int`,
      reportCount: sql<number>`count(distinct ${fieldReports.id})::int`,
      complaintCount: sql<number>`count(distinct ${complaints.id})::int`,
    })
    .from(wards)
    .leftJoin(projects, and(eq(projects.wardId, wards.id)))
    .leftJoin(fieldReports, and(eq(fieldReports.wardId, wards.id)))
    .leftJoin(complaints, and(eq(complaints.wardId, wards.id)))
    .groupBy(wards.id)
    .orderBy(wards.name);
  const assignments = await db.select({ wardId: wardAssignments.wardId, name: users.name, role: users.role }).from(wardAssignments).innerJoin(users, eq(users.id, wardAssignments.userId));
  const visible = hasLgaWideScope(user.role) ? rows : rows.filter((row) => user.wardIds.includes(row.id));

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHeader
        eyebrow="Local government area"
        title="Wards and communities"
        description="Configured wards with operational counts. Approximate coordinates are used for internal mapping only; verified boundaries are not invented."
        actions={can(user, "wards.manage") ? <Modal trigger={<span className="btn btn-primary btn-sm">Add ward</span>} title="Configure a ward" wide><WardCreateForm /></Modal> : undefined}
      />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {visible.map((ward) => {
          const staff = assignments.filter((assignment) => assignment.wardId === ward.id);
          return (
            <Link key={ward.id} href={`/app/wards/${ward.id}`} className="card p-3.5 hover:border-forest-700/35">
              <div className="flex items-start justify-between gap-2">
                <div><p className="text-[13px] font-semibold text-forest-950">{ward.name}</p><p className="font-mono text-[10px] text-ink-400">{ward.code ?? "—"}</p></div>
                <span className={ward.isPublic ? "pill pill-green" : "pill pill-neutral"}>{ward.isPublic ? "Public page" : "Internal"}</span>
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-ink-500">{ward.description ?? "No description configured."}</p>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                <div className="rounded-sm bg-sand-50 px-2 py-1.5"><p className="text-[9.5px] uppercase tracking-[0.06em] text-ink-500">Projects</p><p className="text-sm font-semibold text-ink-900" data-numeric>{ward.projectCount}</p></div>
                <div className="rounded-sm bg-sand-50 px-2 py-1.5"><p className="text-[9.5px] uppercase tracking-[0.06em] text-ink-500">Reports</p><p className="text-sm font-semibold text-ink-900" data-numeric>{ward.reportCount}</p></div>
                <div className="rounded-sm bg-sand-50 px-2 py-1.5"><p className="text-[9.5px] uppercase tracking-[0.06em] text-ink-500">Complaints</p><p className="text-sm font-semibold text-ink-900" data-numeric>{ward.complaintCount}</p></div>
              </div>
              <p className="mt-2 text-[10.5px] text-ink-500">Assigned: {staff.length ? staff.map((member) => member.name).join(", ") : "no officers assigned"}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
