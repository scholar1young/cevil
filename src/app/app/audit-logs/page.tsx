import { desc } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { guardPage } from "@/lib/auth";
import { formatDateTime } from "@/lib/utils";
import { humanize } from "@/lib/constants";
import { EmptyState, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Audit trail" };

export default async function AuditLogsPage() {
  await guardPage("audit.view");
  const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(120);
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader eyebrow="Security" title="Audit trail" description="Sensitive administrative actions with actor, action, affected record, timestamp and context. Records cannot be edited or deleted from the application." />
      <div className="card overflow-hidden">
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Record</th><th>Context</th><th>IP</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="whitespace-nowrap text-[11px] text-ink-600">{formatDateTime(row.createdAt)}</td>
                  <td className="text-[11px] text-ink-800">{row.actorLabel ?? "system"}</td>
                  <td><span className="pill pill-neutral">{humanize(row.action.replaceAll(".", " "))}</span></td>
                  <td className="text-[11px] text-ink-700">{humanize(row.entityType)} <span className="text-ink-400">{row.entityId ?? ""}</span></td>
                  <td className="max-w-[16rem] truncate font-mono text-[10px] text-ink-500">{row.context ? JSON.stringify(row.context) : "—"}</td>
                  <td className="font-mono text-[10px] text-ink-400">{row.ip ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <div className="p-5"><EmptyState title="No audit entries yet" description="Publication, review and privilege changes are recorded here." /></div>}
      </div>
    </div>
  );
}
