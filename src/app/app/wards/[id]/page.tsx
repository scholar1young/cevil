import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { complaints, fieldReports, projects, users, wardAssignments, wards } from "@/db/schema";
import { guardPage } from "@/lib/auth";
import { canAccessWard } from "@/lib/scope";
import { formatDate, percent } from "@/lib/utils";
import { humanize } from "@/lib/constants";
import { EmptyState, PageHeader, Progress, StatusPill } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function WardDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await guardPage("dashboard.view");
  const { id } = await params;
  const wardId = Number(id);
  if (!Number.isFinite(wardId)) notFound();
  const wardRows = await db.select().from(wards).where(eq(wards.id, wardId)).limit(1);
  const ward = wardRows[0];
  if (!ward || !canAccessWard(user, ward.id)) notFound();

  const [wardProjects, wardReports, wardComplaints, staff] = await Promise.all([
    db.select().from(projects).where(eq(projects.wardId, wardId)).orderBy(desc(projects.updatedAt)),
    db.select({ report: fieldReports, author: users.name }).from(fieldReports).innerJoin(users, eq(users.id, fieldReports.submittedById)).where(eq(fieldReports.wardId, wardId)).orderBy(desc(fieldReports.createdAt)).limit(6),
    db.select().from(complaints).where(eq(complaints.wardId, wardId)).orderBy(desc(complaints.createdAt)).limit(6),
    db.select({ name: users.name, role: users.role, title: users.title }).from(wardAssignments).innerJoin(users, eq(users.id, wardAssignments.userId)).where(eq(wardAssignments.wardId, wardId)),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/app/wards" className="mb-3 inline-flex items-center gap-1.5 text-[11.5px] font-medium text-forest-800 hover:underline"><ArrowLeft className="size-3.5" aria-hidden /> All wards</Link>
      <PageHeader eyebrow={`Ward ${ward.code ?? ""}`} title={ward.name} description={ward.description ?? undefined} actions={<span className={ward.isPublic ? "pill pill-green" : "pill pill-neutral"}>{ward.isPublic ? "Public page" : "Internal only"}</span>} />
      <div className="grid gap-3 lg:grid-cols-2">
        <section className="card">
          <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Projects ({wardProjects.length})</h2>
          <ul className="divide-y divide-ink-950/8">
            {wardProjects.length === 0 && <li className="p-4"><EmptyState compact title="No projects in this ward" /></li>}
            {wardProjects.map((project) => (
              <li key={project.id} className="px-3.5 py-2.5">
                <div className="flex items-start justify-between gap-2"><Link href={`/app/projects/${project.id}`} className="text-[12px] font-medium text-ink-900 hover:underline">{project.title}</Link><StatusPill status={project.status} /></div>
                <p className="mt-0.5 text-[10.5px] text-ink-500">{humanize(project.category)} · updated {formatDate(project.updatedAt)} · {project.isPublic ? "published" : "internal"}</p>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Assigned personnel</h2>
          <ul className="divide-y divide-ink-950/8">
            {staff.length === 0 && <li className="px-3.5 py-4 text-[11.5px] text-ink-500">No officers assigned to this ward.</li>}
            {staff.map((member) => (
              <li key={member.name} className="flex items-center justify-between gap-2 px-3.5 py-2.5"><div><p className="text-[12px] font-medium text-ink-900">{member.name}</p><p className="text-[10.5px] text-ink-500">{member.title ?? humanize(member.role)}</p></div><span className="pill pill-neutral">{humanize(member.role)}</span></li>
            ))}
          </ul>
          <p className="border-t border-ink-950/8 px-3.5 py-2 text-[10px] text-ink-400">Territory scope is enforced server-side for every request made by these officers.</p>
        </section>
        <section className="card">
          <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Recent field reports</h2>
          <ul className="divide-y divide-ink-950/8">
            {wardReports.length === 0 && <li className="px-3.5 py-4 text-[11.5px] text-ink-500">No field reports recorded.</li>}
            {wardReports.map(({ report, author }) => (
              <li key={report.id} className="px-3.5 py-2.5"><div className="flex items-start justify-between gap-2"><Link href={`/app/field-reports/${report.id}`} className="text-[12px] font-medium text-ink-900 hover:underline">{report.title}</Link><StatusPill status={report.status} /></div><p className="mt-0.5 text-[10.5px] text-ink-500">{author} · {formatDate(report.eventAt)}</p></li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Citizen complaints</h2>
          <ul className="divide-y divide-ink-950/8">
            {wardComplaints.length === 0 && <li className="px-3.5 py-4 text-[11.5px] text-ink-500">No complaints recorded.</li>}
            {wardComplaints.map((complaint) => (
              <li key={complaint.id} className="px-3.5 py-2.5"><div className="flex items-start justify-between gap-2"><Link href={`/app/complaints/${complaint.id}`} className="text-[12px] font-medium text-ink-900 hover:underline">{humanize(complaint.category)}</Link><StatusPill status={complaint.status} /></div><p className="mt-0.5 text-[10.5px] text-ink-500"><span className="font-mono">{complaint.ref}</span> · {formatDate(complaint.createdAt)}</p></li>
            ))}
          </ul>
        </section>
      </div>
      <div className="card mt-3 p-3.5">
        <p className="text-[11px] text-ink-600">Operational summary: {wardProjects.filter((project) => project.status === "completed").length} of {wardProjects.length} projects verified complete ({percent(wardProjects.filter((project) => project.status === "completed").length, wardProjects.length)}%), {wardComplaints.filter((complaint) => ["resolved", "closed"].includes(complaint.status)).length} of {wardComplaints.length} recent complaints resolved.</p>
        <div className="mt-2"><Progress value={percent(wardProjects.filter((project) => project.status === "completed").length, wardProjects.length)} label="Projects verified complete" /></div>
      </div>
    </div>
  );
}
