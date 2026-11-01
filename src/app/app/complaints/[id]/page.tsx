import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq, inArray } from "drizzle-orm";
import { ArrowLeft, Lock, MessageSquare, Phone } from "lucide-react";
import { db } from "@/db";
import { complaintUpdates, complaints, users, wards } from "@/db/schema";
import { can, guardPage } from "@/lib/auth";
import { canAccessWard } from "@/lib/scope";
import { humanize } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";
import { InfoPair, PageHeader, PriorityTag, StatusPill } from "@/components/ui";
import { ComplaintUpdateForm } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function ComplaintDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await guardPage("complaints.view");
  const { id } = await params;
  const complaintId = Number(id);
  if (!Number.isFinite(complaintId)) notFound();
  const rows = await db
    .select({ complaint: complaints, wardName: wards.name, officer: users.name })
    .from(complaints)
    .leftJoin(wards, eq(wards.id, complaints.wardId))
    .leftJoin(users, eq(users.id, complaints.assignedTo))
    .where(eq(complaints.id, complaintId))
    .limit(1);
  const record = rows[0];
  if (!record) notFound();
  const complaint = record.complaint;
  if (complaint.wardId && !canAccessWard(user, complaint.wardId)) notFound();

  const [updates, staff] = await Promise.all([
    db.select({ update: complaintUpdates, author: users.name }).from(complaintUpdates).leftJoin(users, eq(users.id, complaintUpdates.authorId)).where(eq(complaintUpdates.complaintId, complaintId)).orderBy(asc(complaintUpdates.createdAt)),
    db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.role, ["ward_manager", "chief_of_staff", "field_officer"])).orderBy(users.name),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/app/complaints" className="mb-3 inline-flex items-center gap-1.5 text-[11.5px] font-medium text-forest-800 hover:underline"><ArrowLeft className="size-3.5" aria-hidden /> Complaints</Link>
      <PageHeader eyebrow={`${complaint.ref} · ${record.wardName ?? "Ward not set"}`} title={humanize(complaint.category)} description={complaint.description} actions={<div className="flex gap-1.5"><StatusPill status={complaint.status} /><PriorityTag priority={complaint.priority} /></div>} />
      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-3">
          <section className="card p-3.5">
            <h2 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-900"><MessageSquare className="size-3.5 text-forest-700" aria-hidden /> Update history</h2>
            <ul className="mt-2 divide-y divide-ink-950/8">
              {updates.length === 0 && <li className="py-3 text-[11.5px] text-ink-500">No updates recorded yet.</li>}
              {updates.map(({ update, author }) => (
                <li key={update.id} className="py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={update.isPublic ? "pill pill-green" : "pill pill-neutral"}>{update.isPublic ? "Public update" : "Internal note"}</span>
                    {update.statusChange && <span className="pill pill-blue">{humanize(update.statusChange)}</span>}
                    <span className="text-[10px] text-ink-400">{author ?? "System"} · {formatDateTime(update.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-ink-700">{update.body}</p>
                </li>
              ))}
            </ul>
          </section>
          {can(user, "complaints.manage") && (
            <section className="card p-3.5">
              <h2 className="text-[12.5px] font-semibold text-ink-900">Manage complaint</h2>
              <p className="mb-2 mt-0.5 text-[10.5px] leading-relaxed text-ink-500">Public updates are visible to the resident when they track this reference. Internal notes stay staff-only.</p>
              <ComplaintUpdateForm complaintId={complaint.id} staff={staff} />
            </section>
          )}
        </div>
        <aside className="space-y-3">
          <section className="card">
            <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Citizen details</h2>
            <dl className="grid gap-3 p-3.5">
              <InfoPair label="Contact preference" value={humanize(complaint.contactChannel)} />
              <InfoPair label="Contact value" value={complaint.contactValue ? <span className="inline-flex items-center gap-1"><Phone className="size-3" aria-hidden />{complaint.contactValue}</span> : "Not provided"} />
              <InfoPair label="Name" value={complaint.contactName ?? "Not provided"} />
              <InfoPair label="Location note" value={complaint.locationNote ?? "Not provided"} />
              <InfoPair label="Received" value={formatDateTime(complaint.createdAt)} />
              <InfoPair label="Response target" value={formatDateTime(complaint.responseDueAt)} />
              <InfoPair label="Assigned officer" value={record.officer ?? "Unassigned"} />
              <InfoPair label="Source" value={humanize(complaint.source)} />
            </dl>
            <p className="flex items-start gap-1.5 border-t border-ink-950/8 px-3.5 py-2.5 text-[10px] leading-relaxed text-ink-500"><Lock className="mt-0.5 size-3 shrink-0" aria-hidden /> Personal contact information is sensitive. Do not copy it into public updates or published content.</p>
          </section>
          {complaint.resolutionSummary && (
            <section className="card p-3.5">
              <h2 className="text-[12.5px] font-semibold text-forest-900">Resolution recorded</h2>
              <p className="mt-1 text-[11.5px] leading-relaxed text-ink-700">{complaint.resolutionSummary}</p>
              <p className="mt-1 text-[10px] text-ink-400">Resolved {formatDateTime(complaint.resolvedAt)}</p>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
