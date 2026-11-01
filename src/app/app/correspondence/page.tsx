import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { correspondence, users } from "@/db/schema";
import { guardPage } from "@/lib/auth";
import { formatDate } from "@/lib/utils";
import { humanize } from "@/lib/constants";
import { EmptyState, PageHeader, StatusPill } from "@/components/ui";
import { Modal } from "@/components/interactive";
import { CorrespondenceForm, CorrespondenceUpdateForm } from "@/components/forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Correspondence" };

export default async function CorrespondencePage() {
  await guardPage("correspondence.manage");
  const rows = await db.select({ record: correspondence, officer: users.name }).from(correspondence).leftJoin(users, eq(users.id, correspondence.officerId)).orderBy(desc(correspondence.receivedOrSentAt));
  const staff = await db.select({ id: users.id, name: users.name }).from(users).orderBy(users.name);
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow="Official records"
        title="Correspondence register"
        description="Incoming and outgoing correspondence with reference numbers, follow-up deadlines and access classification. Never published."
        actions={<Modal trigger={<span className="btn btn-primary btn-sm">Register correspondence</span>} title="Register correspondence" wide><CorrespondenceForm staff={staff} /></Modal>}
      />
      <div className="card divide-y divide-ink-950/8">
        {rows.length === 0 && <div className="p-5"><EmptyState title="No correspondence registered" description="Incoming and outgoing letters are recorded here with follow-up deadlines." /></div>}
        {rows.map(({ record, officer }) => (
          <article key={record.id} className="p-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusPill status={record.status} />
                  <span className="pill pill-blue">{humanize(record.direction)}</span>
                  <span className={record.confidentiality === "restricted" ? "pill pill-red" : "pill pill-neutral"}>{humanize(record.confidentiality)}</span>
                </div>
                <h2 className="mt-1.5 text-[13px] font-semibold text-ink-950">{record.subject}</h2>
                <p className="mt-0.5 text-[10.5px] text-ink-400"><span className="font-mono">{record.ref}</span> · {formatDate(record.receivedOrSentAt)} · from {record.fromOffice ?? "—"} to {record.toOffice ?? "—"} · {officer ?? "Unassigned"} · follow-up {formatDate(record.followUpDueAt)}</p>
                {record.summary && <p className="mt-1 text-[11.5px] leading-relaxed text-ink-600">{record.summary}</p>}
                {record.responseNote && <p className="mt-1 text-[10.5px] text-forest-800">Action recorded: {record.responseNote}</p>}
              </div>
            </div>
            <CorrespondenceUpdateForm correspondenceId={record.id} />
          </article>
        ))}
      </div>
    </div>
  );
}
