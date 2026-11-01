import Link from "next/link";
import { and, eq, inArray } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { projectMilestones, projects, wards } from "@/db/schema";
import { canAccessWard, visibleProjectIds } from "@/lib/scope";
import { guardPage } from "@/lib/auth";
import { PageHeader, Alert } from "@/components/ui";
import { FieldReportForm } from "@/components/field-report-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "New field report" };

export default async function NewFieldReportPage({ searchParams }: { searchParams: Promise<{ title?: string; description?: string; wardId?: string; projectId?: string; category?: string }> }) {
  const user = await guardPage("reports.create");
  const params = await searchParams;
  const wardRows = await db.select({ id: wards.id, name: wards.name }).from(wards).orderBy(wards.name);
  const projectIds = await visibleProjectIds(user);
  const projectRows = await db
    .select({ id: projects.id, title: projects.title })
    .from(projects)
    .where(projectIds === null ? undefined : projectIds.length ? inArray(projects.id, projectIds) : eq(projects.id, -1))
    .orderBy(projects.title);
  const milestoneRows = projectRows.length ? await db.select({ id: projectMilestones.id, title: projectMilestones.title, projectId: projectMilestones.projectId }).from(projectMilestones).where(inArray(projectMilestones.projectId, projectRows.map((row) => row.id))) : [];

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/app/field-reports" className="mb-3 inline-flex items-center gap-1.5 text-[11.5px] font-medium text-forest-800 hover:underline"><ArrowLeft className="size-3.5" aria-hidden /> Field reports</Link>
      <PageHeader eyebrow="Field evidence" title="New field report" description="Short, focused reports with photographs are more useful than long descriptions. Work offline where coverage is poor." />
      <div className="mb-3"><Alert tone="info" title="How offline reporting works">This form saves to this device first. A report is only counted as submitted once the server confirms receipt. Keep the app installed for the most reliable experience.</Alert></div>
      <FieldReportForm user={{ email: user.email, name: user.name }} wards={wardRows.filter((ward) => canAccessWard(user, ward.id))} projects={projectRows} milestones={milestoneRows} />
      {params.title && <p className="mt-2 text-[10.5px] text-ink-400">Draft prefill: {params.title}</p>}
    </div>
  );
}
