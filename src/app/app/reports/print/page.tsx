import { and, gte, lte, eq } from "drizzle-orm";
import { db } from "@/db";
import { complaints, fieldReports, projects, tasks, wards } from "@/db/schema";
import { guardPage } from "@/lib/auth";
import { projectVisibility } from "@/lib/scope";
import { getBranding } from "@/lib/settings";
import { formatDate, formatDateTime, percent } from "@/lib/utils";
import { PrintButton } from "@/components/print-button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Executive summary" };

export default async function PrintReportPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const user = await guardPage("analytics.view");
  const params = await searchParams;
  const now = new Date();
const from = params.from
  ? new Date(params.from)
  : new Date(now.getTime() - 90 * 86_400_000);
const to = params.to ? new Date(params.to) : now;
  const branding = await getBranding();
  const scope = await projectVisibility(user);
  const [projectRows, complaintRows, reportRows, taskRows] = await Promise.all([
    db.select({ title: projects.title, status: projects.status, ward: wards.name, ref: projects.ref }).from(projects).leftJoin(wards, eq(wards.id, projects.wardId)).where(scope).orderBy(projects.title),
    db.select({ category: complaints.category, status: complaints.status }).from(complaints).where(and(gte(complaints.createdAt, from), lte(complaints.createdAt, to))),
    db.select({ status: fieldReports.status }).from(fieldReports).where(and(gte(fieldReports.createdAt, from), lte(fieldReports.createdAt, to))),
    db.select({ status: tasks.status, dueAt: tasks.dueAt }).from(tasks).where(and(gte(tasks.createdAt, from), lte(tasks.createdAt, to))),
  ]);
  return (
    <div className="mx-auto max-w-3xl bg-white p-6 print:p-0">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-forest-700">Executive summary</p>
          <h1 className="font-display text-2xl text-forest-950">{branding.lgaName}</h1>
        </div>
        <div className="no-print"><PrintButton /></div>
      </div>
      <dl className="grid grid-cols-2 gap-2 border-y border-ink-950/15 py-2.5 text-[11px] sm:grid-cols-4">
        <div><dt className="text-ink-500">Reporting period</dt><dd className="font-medium text-ink-900">{formatDate(from)} – {formatDate(to)}</dd></div>
        <div><dt className="text-ink-500">Generated</dt><dd className="font-medium text-ink-900">{formatDateTime(new Date())}</dd></div>
        <div><dt className="text-ink-500">Prepared for</dt><dd className="font-medium text-ink-900">{user.name}</dd></div>
        <div><dt className="text-ink-500">Scope</dt><dd className="font-medium text-ink-900">{user.role === "chairman" ? "Whole LGA" : `${user.wardIds.length} assigned ward(s)`}</dd></div>
      </dl>
      <h2 className="mt-4 font-display text-lg text-forest-950">Summary findings</h2>
      <ul className="mt-1.5 space-y-1 text-[11.5px] text-ink-700">
        <li>• {projectRows.length} projects in scope, of which {projectRows.filter((row) => row.status === "completed").length} are verified complete and {projectRows.filter((row) => ["delayed", "blocked"].includes(row.status)).length} are delayed or blocked.</li>
        <li>• {complaintRows.length} citizen reports received in the period; {complaintRows.filter((row) => ["resolved", "closed"].includes(row.status)).length} resolved ({percent(complaintRows.filter((row) => ["resolved", "closed"].includes(row.status)).length, complaintRows.length)}%).</li>
        <li>• {reportRows.length} field reports submitted; {reportRows.filter((row) => row.status === "approved").length} approved after review.</li>
        <li>• {taskRows.filter((row) => row.status !== "completed").length} administrative tasks remain open, {taskRows.filter((row) => row.dueAt && row.dueAt < new Date() && row.status !== "completed").length} past their deadline.</li>
      </ul>
      <h2 className="mt-4 font-display text-lg text-forest-950">Project register</h2>
      <table className="data-table mt-1.5">
        <thead><tr><th>Reference</th><th>Project</th><th>Ward</th><th>Status</th></tr></thead>
        <tbody>{projectRows.map((row) => <tr key={row.ref}><td className="font-mono text-[10px]">{row.ref}</td><td>{row.title}</td><td>{row.ward ?? "—"}</td><td>{row.status.replaceAll("_", " ")}</td></tr>)}</tbody>
      </table>
      <p className="mt-4 text-[10px] leading-relaxed text-ink-500">
        Source and verification note: this summary is generated from live application records visible to the preparing officer. Reported,
        reviewed and verified states are distinguished. Figures exclude records outside the officer&apos;s scope. This document does not
        include personal citizen information, internal correspondence or unapproved media.
      </p>
      <p className="mt-2 text-[9px] text-ink-400">Cevil · {branding.lgaName} · {branding.officeAddress}</p>
    </div>
  );
}
