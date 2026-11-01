import { asc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { instructions, tasks, users } from "@/db/schema";
import { can, guardPage } from "@/lib/auth";
import { formatDate } from "@/lib/utils";
import { humanize } from "@/lib/constants";
import { EmptyState, PageHeader, StatusPill } from "@/components/ui";
import { InstructionForm, InstructionUpdateForm } from "@/components/forms";
import { Modal } from "@/components/interactive";

export const dynamic = "force-dynamic";
export const metadata = { title: "Official instructions" };

export default async function InstructionsPage() {
  const user = await guardPage("instructions.acknowledge");
  const rows = await db
    .select({ instruction: instructions, issuer: users.name })
    .from(instructions)
    .leftJoin(users, eq(users.id, instructions.issuedById))
    .where(or(eq(instructions.recipientId, user.id), eq(instructions.issuedById, user.id)))
    .orderBy(asc(instructions.dueAt));
  const [staff, taskRows] = await Promise.all([
    db.select({ id: users.id, name: users.name }).from(users).orderBy(users.name),
    db.select({ id: tasks.id, title: tasks.title }).from(tasks).where(inArray(tasks.status, ["not_started", "in_progress", "awaiting_review", "blocked"])),
  ]);
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        eyebrow="Executive direction"
        title="Official instructions"
        description="Recorded instructions are private to the issuer, the recipient and the Chairman. Acknowledgement and completion evidence are tracked."
        actions={can(user, "instructions.issue") ? (
          <Modal trigger={<span className="btn btn-primary btn-sm">Issue instruction</span>} title="Issue an official instruction" wide>
            <InstructionForm staff={staff} tasks={taskRows} />
          </Modal>
        ) : undefined}
      />
      <div className="space-y-2.5">
        {rows.length === 0 && <EmptyState title="No instructions addressed to you" description="Instructions issued by the Chairman or Chief of Staff appear here for acknowledgement." />}
        {rows.map(({ instruction, issuer }) => {
          const overdue = instruction.dueAt && instruction.dueAt < new Date() && instruction.reviewStatus !== "completed";
          return (
            <article key={instruction.id} className={`card p-3.5 ${overdue ? "border-danger/30" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusPill status={instruction.reviewStatus} />
                    {overdue && <span className="pill pill-red">Overdue</span>}
                    <span className="pill pill-neutral">Issued by {issuer ?? "Chairman"}</span>
                  </div>
                  <h2 className="mt-1.5 text-[13px] font-semibold text-ink-950">{instruction.subject}</h2>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-600">{instruction.requiredAction}</p>
                  <p className="mt-1 text-[10.5px] text-ink-400"><span className="font-mono">{instruction.ref}</span> · issued {formatDate(instruction.createdAt)} · deadline {formatDate(instruction.dueAt)} · {instruction.acknowledgedAt ? `acknowledged ${formatDate(instruction.acknowledgedAt)}` : "not acknowledged"}</p>
                  {instruction.completionEvidence && <p className="mt-1 rounded-sm bg-forest-50 px-2 py-1 text-[10.5px] text-forest-900">Completion evidence: {instruction.completionEvidence}</p>}
                </div>
                <span className="text-[10.5px] text-ink-500">{humanize(instruction.reviewStatus)}</span>
              </div>
              {instruction.recipientId === user.id && instruction.reviewStatus !== "completed" && <InstructionUpdateForm instructionId={instruction.id} acknowledged={Boolean(instruction.acknowledgedAt)} />}
            </article>
          );
        })}
      </div>
    </div>
  );
}
