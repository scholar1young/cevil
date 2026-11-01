import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { ArrowLeft, MapPin } from "lucide-react";
import { db } from "@/db";
import { fieldReports, media, projects, reportReviews, users, wards } from "@/db/schema";
import { can, guardPage } from "@/lib/auth";
import { canAccessFieldReport } from "@/lib/scope";
import { humanize } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";
import { mediaUrl } from "@/lib/media";
import { Alert, InfoPair, PageHeader, StatusPill } from "@/components/ui";
import { ReportReviewForm } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function FieldReportDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await guardPage("reports.view");
  const { id } = await params;
  const reportId = Number(id);
  if (!Number.isFinite(reportId)) notFound();
  const rows = await db
    .select({ report: fieldReports, wardName: wards.name, author: users.name, projectTitle: projects.title, projectId: projects.id })
    .from(fieldReports)
    .innerJoin(wards, eq(wards.id, fieldReports.wardId))
    .innerJoin(users, eq(users.id, fieldReports.submittedById))
    .leftJoin(projects, eq(projects.id, fieldReports.projectId))
    .where(eq(fieldReports.id, reportId))
    .limit(1);
  const record = rows[0];
  if (!record) notFound();
  const report = record.report;
  const hasAccess = await canAccessFieldReport(user, {
  id: report.id,
  wardId: report.wardId,
  submittedById: report.submittedById,
  projectId: report.projectId,
});

if (!hasAccess) notFound();

  const [evidence, reviews] = await Promise.all([
    db.select({ id: media.id, caption: media.caption, mimeType: media.mimeType, capturedAt: media.capturedAt, fileName: media.fileName, sizeBytes: media.sizeBytes }).from(media).where(and(eq(media.ownerType, "field_report"), eq(media.ownerId, reportId))),
    db.select({ review: reportReviews, reviewer: users.name }).from(reportReviews).leftJoin(users, eq(users.id, reportReviews.reviewerId)).where(eq(reportReviews.reportId, reportId)).orderBy(desc(reportReviews.createdAt)),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/app/field-reports" className="mb-3 inline-flex items-center gap-1.5 text-[11.5px] font-medium text-forest-800 hover:underline"><ArrowLeft className="size-3.5" aria-hidden /> Field reports</Link>
      <PageHeader eyebrow={`${report.ref} · ${record.wardName} Ward`} title={report.title} description={report.description} actions={<StatusPill status={report.status} />} />

      <div className="grid gap-3">
        <section className="card">
          <dl className="grid grid-cols-2 gap-3 p-3.5 sm:grid-cols-3">
            <InfoPair label="Submitted by" value={record.author} />
            <InfoPair label="Event time" value={formatDateTime(report.eventAt)} />
            <InfoPair label="Synced to server" value={report.syncedAt ? formatDateTime(report.syncedAt) : "Not recorded"} />
            <InfoPair label="Category" value={humanize(report.category)} />
            <InfoPair label="Priority" value={humanize(report.priority)} />
            <InfoPair label="Linked project" value={record.projectId ? <Link href={`/app/projects/${record.projectId}`} className="text-forest-800 underline underline-offset-2">{record.projectTitle}</Link> : "—"} />
            <InfoPair label="GPS" value={report.lat !== null && report.lng !== null ? `${report.lat.toFixed(5)}, ${report.lng.toFixed(5)}${report.accuracyM ? ` (±${Math.round(report.accuracyM)}m)` : ""}` : "Not supplied"} />
            <InfoPair label="Reviewer" value={report.reviewerId ? "Assigned" : "Not reviewed"} />
            <InfoPair label="Reviewed" value={report.reviewedAt ? formatDateTime(report.reviewedAt) : "—"} />
          </dl>
          {report.recommendedAction && <p className="border-t border-ink-950/8 px-3.5 py-2.5 text-[11.5px] text-ink-700"><span className="font-semibold">Recommended action:</span> {report.recommendedAction}</p>}
          {report.reviewComment && <p className="border-t border-ink-950/8 bg-forest-50 px-3.5 py-2.5 text-[11.5px] text-forest-900"><span className="font-semibold">Review comment:</span> {report.reviewComment}</p>}
        </section>

        <section className="card">
          <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Evidence ({evidence.length})</h2>
          {evidence.length === 0 ? <p className="px-3.5 py-4 text-[11.5px] text-ink-500">No photographs or videos attached. Text-only reports are accepted but reviewers may request evidence.</p> : (
            <div className="grid grid-cols-2 gap-2 p-3.5 sm:grid-cols-3">
              {evidence.map((item) => (
                <figure key={item.id}>
                  {item.mimeType.startsWith("video/") ? (
                    <video controls src={mediaUrl(item.id)} className="aspect-square w-full rounded-sm border border-ink-950/10 bg-black object-cover" />
                  ) : (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={mediaUrl(item.id)} alt={item.caption ?? "Field evidence"} className="aspect-square w-full rounded-sm border border-ink-950/10 object-cover" loading="lazy" />
                  )}
                  <figcaption className="mt-1 text-[10px] text-ink-500">{item.caption ?? item.fileName} · {(item.sizeBytes / 1000).toFixed(0)}KB{item.capturedAt ? ` · captured ${formatDateTime(item.capturedAt)}` : ""}</figcaption>
                </figure>
              ))}
            </div>
          )}
          <p className="border-t border-ink-950/8 px-3.5 py-2 text-[10px] leading-relaxed text-ink-400">
  Private evidence. Access is restricted to authorised users according
  to their role and assigned scope. Cevil does not verify that an image
  is unaltered.
</p>
        </section>

        <section className="card">
          <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Review history</h2>
          <ul className="divide-y divide-ink-950/8">
            {reviews.length === 0 && <li className="px-3.5 py-4 text-[11.5px] text-ink-500">No review decisions recorded yet.</li>}
            {reviews.map(({ review, reviewer }) => (
              <li key={review.id} className="px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2"><StatusPill status={review.decision} /><span className="text-[10.5px] text-ink-500">{reviewer ?? "Reviewer"} · {formatDateTime(review.createdAt)}</span></div>
                {review.comment && <p className="mt-1 text-[11.5px] leading-relaxed text-ink-700">{review.comment}</p>}
              </li>
            ))}
          </ul>
          {can(user, "reports.review") && (
            <div className="border-t border-ink-950/8 px-3.5 py-3">
              {report.status === "approved" ? <Alert tone="success" title="Approved evidence">This report has been approved. Further decisions are still recorded for accountability.</Alert> : <ReportReviewForm reportId={report.id} />}
            </div>
          )}
          {!can(user, "reports.review") && <div className="border-t border-ink-950/8 px-3.5 py-3"><p className="text-[11px] text-ink-500">Feedback from your reviewer appears here. Rejected reports can be corrected and resubmitted as a new report.</p></div>}
        </section>
        {report.lat !== null && (
          <p className="flex items-center gap-1.5 px-1 text-[10.5px] text-ink-400"><MapPin className="size-3" aria-hidden /> Location was captured by the device at submission time and was not edited by an administrator.</p>
        )}
      </div>
    </div>
  );
}
