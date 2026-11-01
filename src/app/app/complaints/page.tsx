import Link from "next/link";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { complaints, users, wards } from "@/db/schema";
import { guardPage } from "@/lib/auth";
import { wardVisibility } from "@/lib/scope";
import { COMPLAINT_STATUSES, humanize } from "@/lib/constants";
import { formatDate, relativeTime } from "@/lib/utils";
import { EmptyState, PageHeader, PriorityTag, StatusPill } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Citizen complaints" };

export default async function ComplaintsPage({ searchParams }: { searchParams: Promise<{ status?: string; ward?: string }> }) {
  const user = await guardPage("complaints.view");
  const params = await searchParams;
  const scope = wardVisibility(user, complaints.wardId);
  const rows = await db
    .select({ complaint: complaints, wardName: wards.name, officer: users.name })
    .from(complaints)
    .leftJoin(wards, eq(wards.id, complaints.wardId))
    .leftJoin(users, eq(users.id, complaints.assignedTo))
    .where(and(scope, params.status ? sql`${complaints.status} = ${params.status}` : undefined, params.ward ? eq(complaints.wardId, Number(params.ward)) : undefined))
    .orderBy(desc(complaints.createdAt));
  const wardRows = await db.select({ id: wards.id, name: wards.name }).from(wards).orderBy(wards.name);
  const overdue = rows.filter((row) => row.complaint.responseDueAt && row.complaint.responseDueAt < new Date() && !["resolved", "closed"].includes(row.complaint.status));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader eyebrow="Citizen service desk" title="Complaints and requests" description="Resident reports routed to your scope. Public updates are separate from internal notes." />
      <div className="mb-4 grid grid-cols-2 gap-2 sm:max-w-lg sm:grid-cols-4">
        <div className="rounded-md border border-ink-950/10 bg-white p-2.5"><p className="text-[10px] uppercase tracking-[0.08em] text-ink-500">Open</p><p className="mt-1 text-xl font-semibold" data-numeric>{rows.filter((row) => !["resolved", "closed"].includes(row.complaint.status)).length}</p></div>
        <div className="rounded-md border border-danger/20 bg-danger-tint p-2.5"><p className="text-[10px] uppercase tracking-[0.08em] text-danger">Past target</p><p className="mt-1 text-xl font-semibold text-[#7f2226]" data-numeric>{overdue.length}</p></div>
        <div className="rounded-md border border-amber-soft/25 bg-amber-tint p-2.5"><p className="text-[10px] uppercase tracking-[0.08em] text-[#6d440c]">Escalated</p><p className="mt-1 text-xl font-semibold text-[#6d440c]" data-numeric>{rows.filter((row) => row.complaint.isEscalated).length}</p></div>
        <div className="rounded-md border border-forest-700/20 bg-forest-50 p-2.5"><p className="text-[10px] uppercase tracking-[0.08em] text-forest-700">Resolved</p><p className="mt-1 text-xl font-semibold text-forest-900" data-numeric>{rows.filter((row) => row.complaint.status === "resolved").length}</p></div>
      </div>
      <form method="get" className="card mb-3 flex flex-wrap items-end gap-2 p-3">
        <div><label className="label" htmlFor="status">Status</label><select className="select" id="status" name="status" defaultValue={params.status ?? ""}><option value="">All</option>{COMPLAINT_STATUSES.map((status) => <option key={status} value={status}>{humanize(status)}</option>)}</select></div>
        <div><label className="label" htmlFor="ward">Ward</label><select className="select" id="ward" name="ward" defaultValue={params.ward ?? ""}><option value="">All wards</option>{wardRows.map((ward) => <option key={ward.id} value={ward.id}>{ward.name}</option>)}</select></div>
        <button className="btn btn-secondary btn-sm" type="submit">Apply filters</button>
        <Link href="/app/complaints" className="btn btn-ghost btn-sm">Reset</Link>
      </form>
      <div className="card divide-y divide-ink-950/8">
        {rows.length === 0 && <div className="p-5"><EmptyState title="No complaints in your scope" description="Resident reports submitted through the public service desk appear here." /></div>}
        {rows.map(({ complaint, wardName, officer }) => {
          const isOverdue = complaint.responseDueAt && complaint.responseDueAt < new Date() && !["resolved", "closed"].includes(complaint.status);
          return (
            <article key={complaint.id} className="flex flex-wrap items-start justify-between gap-3 p-3.5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusPill status={complaint.status} />
                  <PriorityTag priority={complaint.priority} />
                  {complaint.isEscalated && <span className="pill pill-red">Escalated</span>}
                  {isOverdue && <span className="pill pill-red">Past response target</span>}
                </div>
                <h2 className="mt-1.5 text-[13px] font-semibold text-ink-950"><Link href={`/app/complaints/${complaint.id}`} className="hover:underline underline-offset-2">{humanize(complaint.category)} — {wardName ?? "ward not set"}</Link></h2>
                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-ink-600">{complaint.description}</p>
                <p className="mt-1 text-[10.5px] text-ink-400"><span className="font-mono">{complaint.ref}</span> · received {relativeTime(complaint.createdAt)} · target {formatDate(complaint.responseDueAt)} · {officer ? `assigned to ${officer}` : "unassigned"}</p>
              </div>
              <Link href={`/app/complaints/${complaint.id}`} className="btn btn-secondary btn-sm">Manage</Link>
            </article>
          );
        })}
      </div>
    </div>
  );
}
