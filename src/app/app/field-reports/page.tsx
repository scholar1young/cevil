import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db } from "@/db";
import { fieldReports, projects, users, wards } from "@/db/schema";
import { can, guardPage } from "@/lib/auth";
import { wardVisibility } from "@/lib/scope";
import { humanize } from "@/lib/constants";
import { formatDate, relativeTime } from "@/lib/utils";
import { EmptyState, PageHeader, PriorityTag, StatusPill } from "@/components/ui";
import { ReportReviewForm } from "@/components/forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Field reports" };

export default async function FieldReportsPage({ searchParams }: { searchParams: Promise<{ status?: string; ward?: string }> }) {
  const user = await guardPage("reports.view");
  const params = await searchParams;
  const scope = user.role === "field_officer" ? eq(fieldReports.submittedById, user.id) : wardVisibility(user, fieldReports.wardId);
  const rows = await db
    .select({ report: fieldReports, wardName: wards.name, author: users.name, projectTitle: projects.title })
    .from(fieldReports)
    .innerJoin(wards, eq(wards.id, fieldReports.wardId))
    .innerJoin(users, eq(users.id, fieldReports.submittedById))
    .leftJoin(projects, eq(projects.id, fieldReports.projectId))
    .where(and(scope, params.status ? sql`${fieldReports.status} = ${params.status}` : undefined, params.ward ? eq(fieldReports.wardId, Number(params.ward)) : undefined))
    .orderBy(desc(fieldReports.createdAt));

  const counts = {
    submitted: rows.filter((row) => row.report.status === "submitted").length,
    approved: rows.filter((row) => row.report.status === "approved").length,
    rejected: rows.filter((row) => row.report.status === "rejected").length,
  };

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        eyebrow="Field evidence"
        title="Field reports"
        description={user.role === "field_officer" ? "Your submissions and review feedback. Reports saved offline appear here after the server confirms receipt." : "Review submitted evidence. Approving a report records the reviewer and comment permanently."}
        actions={can(user, "reports.create") ? <Link href="/app/field-reports/new" className="btn btn-primary btn-sm"><Plus className="size-3.5" aria-hidden /> New report</Link> : undefined}
      />
      <div className="mb-4 grid grid-cols-3 gap-2 sm:max-w-md">
        <div className="rounded-md border border-ink-950/10 bg-white p-2.5"><p className="text-[10px] uppercase tracking-[0.08em] text-ink-500">Awaiting review</p><p className="mt-1 text-xl font-semibold text-ink-950" data-numeric>{counts.submitted}</p></div>
        <div className="rounded-md border border-forest-700/20 bg-forest-50 p-2.5"><p className="text-[10px] uppercase tracking-[0.08em] text-forest-700">Approved</p><p className="mt-1 text-xl font-semibold text-forest-900" data-numeric>{counts.approved}</p></div>
        <div className="rounded-md border border-danger/20 bg-danger-tint p-2.5"><p className="text-[10px] uppercase tracking-[0.08em] text-danger">Rejected</p><p className="mt-1 text-xl font-semibold text-[#7f2226]" data-numeric>{counts.rejected}</p></div>
      </div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {[
          { label: "All", value: "" },
          { label: "Submitted", value: "submitted" },
          { label: "Under review", value: "under_review" },
          { label: "Approved", value: "approved" },
          { label: "Returned", value: "returned" },
          { label: "Rejected", value: "rejected" },
        ].map((option) => (
          <Link key={option.value} href={option.value ? `/app/field-reports?status=${option.value}` : "/app/field-reports"} className={params.status === option.value || (!params.status && !option.value) ? "pill pill-green" : "pill pill-neutral"}>{option.label}</Link>
        ))}
      </div>
      <div className="space-y-2.5">
        {rows.length === 0 && <EmptyState title="No field reports yet" description="Reports submitted from the field appear here with their evidence and review status." />}
        {rows.map(({ report, wardName, author, projectTitle }) => (
          <article key={report.id} className="card p-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusPill status={report.status} />
                  <PriorityTag priority={report.priority} />
                  <span className="pill pill-neutral">{humanize(report.category)}</span>
                </div>
                <h2 className="mt-1.5 text-[13.5px] font-semibold text-ink-950"><Link href={`/app/field-reports/${report.id}`} className="hover:text-forest-800 hover:underline underline-offset-2">{report.title}</Link></h2>
                <p className="mt-0.5 text-[11px] text-ink-500">{report.ref} · {wardName}{projectTitle ? ` · ${projectTitle}` : ""} · {author}</p>
                <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-ink-600">{report.description}</p>
                <p className="mt-1 text-[10.5px] text-ink-400">Event {formatDate(report.eventAt)} · submitted {relativeTime(report.createdAt)}{report.reviewComment ? ` · review: ${report.reviewComment}` : ""}</p>
              </div>
              <Link href={`/app/field-reports/${report.id}`} className="btn btn-secondary btn-sm">Open</Link>
            </div>
            {can(user, "reports.review") && ["submitted", "under_review"].includes(report.status) && <ReportReviewForm reportId={report.id} />}
          </article>
        ))}
      </div>
    </div>
  );
}
