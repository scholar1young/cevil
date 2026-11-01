import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { users, wardAssignments, wards } from "@/db/schema";
import { guardPage } from "@/lib/auth";
import { formatDate } from "@/lib/utils";
import { humanize, ROLES } from "@/lib/constants";
import { Avatar, PageHeader, StatusPill } from "@/components/ui";
import { StaffCreateForm, StaffStatusForm, StaffWardsForm } from "@/components/forms";
import { Modal } from "@/components/interactive";

export const dynamic = "force-dynamic";
export const metadata = { title: "Team and access" };

export default async function TeamPage() {
  const user = await guardPage("team.manage");
  const [rows, wardRows, assignments] = await Promise.all([
    db.select().from(users).orderBy(desc(users.createdAt)),
    db.select({ id: wards.id, name: wards.name }).from(wards).orderBy(wards.name),
    db.select({ userId: wardAssignments.userId, wardId: wardAssignments.wardId }).from(wardAssignments),
  ]);
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow="Access control"
        title="Team and access"
        description="Create and control staff accounts, assign ward territory and review roles. Only the Chairman can change accounts or permissions."
        actions={<Modal trigger={<span className="btn btn-primary btn-sm">Create staff account</span>} title="Create a staff account" wide><StaffCreateForm wards={wardRows} /></Modal>}
      />
      <div className="mb-3 grid gap-2 sm:grid-cols-3">
        {ROLES.map((role) => (
          <div key={role.value} className="rounded-md border border-ink-950/10 bg-white px-2.5 py-2">
            <p className="text-[11px] font-semibold text-ink-900">{role.label}</p>
            <p className="mt-0.5 text-[10px] leading-relaxed text-ink-500">{role.summary}</p>
            <p className="mt-1 text-[10px] font-medium text-forest-800">{rows.filter((row) => row.role === role.value).length} account(s)</p>
          </div>
        ))}
      </div>
      <div className="space-y-2.5">
        {rows.map((member) => {
          const assigned = assignments.filter((assignment) => assignment.userId === member.id).map((assignment) => assignment.wardId);
          const isSelf = member.id === user.id;
          return (
            <article key={member.id} className="card p-3.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <Avatar name={member.name} size={32} />
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold text-ink-950">{member.name}{isSelf && <span className="ml-1.5 text-[10px] font-normal text-ink-400">(you)</span>}</p>
                    <p className="text-[10.5px] text-ink-500">{member.title ?? humanize(member.role)} · {member.email}</p>
                    <p className="mt-0.5 text-[10px] text-ink-400">Role: {humanize(member.role)} · created {formatDate(member.createdAt)} · last sign-in {member.lastLoginAt ? formatDate(member.lastLoginAt) : "never"}</p>
                    <p className="mt-0.5 text-[10px] text-ink-500">Wards: {assigned.length ? assigned.map((wardId) => wardRows.find((ward) => ward.id === wardId)?.name).filter(Boolean).join(", ") : "LGA-wide / none"}</p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <StatusPill status={member.status} />
                  {!isSelf && member.role !== "chairman" && <StaffStatusForm userId={member.id} status={member.status} />}
                </div>
              </div>
              {!isSelf && (
                <div className="mt-2 max-w-sm">
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-400">Territory assignments</p>
                  <StaffWardsForm userId={member.id} wards={wardRows} selected={assigned} />
                </div>
              )}
            </article>
          );
        })}
      </div>
      <p className="mt-3 text-[10px] leading-relaxed text-ink-400">Suspending an account revokes active sessions immediately. Role and territory changes apply to server-side checks on the next request. Privilege changes are recorded in the audit trail.</p>
    </div>
  );
}
