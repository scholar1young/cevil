import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { acknowledgeNotificationAction } from "@/actions/admin";
import { markNotificationsReadAction } from "@/actions/governance";
import { formatDateTime } from "@/lib/utils";
import { humanize } from "@/lib/constants";
import { ActionForm, SubmitButton } from "@/components/interactive";
import { EmptyState, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await requireUser();
  const rows = await db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(60);
  const unread = rows.filter((row) => !row.isRead).length;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="Notifications"
        title="Notification centre"
        description="Assignments, review decisions, escalations and reminders. In-app notifications are the baseline; external messaging is only used when configured."
        actions={unread > 0 ? <ActionForm action={markNotificationsReadAction}><SubmitButton variant="secondary" size="sm">Mark all as read</SubmitButton></ActionForm> : undefined}
      />
      <div className="card divide-y divide-ink-950/8">
        {rows.length === 0 && <div className="p-5"><EmptyState title="No notifications" description="You will be notified when work is assigned or a review decision is made." /></div>}
        {rows.map((row) => (
          <article key={row.id} className={`p-3.5 ${row.isRead ? "" : "bg-forest-50/40"}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={row.kind === "urgent" || row.kind === "escalation" ? "pill pill-red" : row.kind === "review" ? "pill pill-amber" : "pill pill-neutral"}>{humanize(row.kind)}</span>
                  {!row.isRead && <span className="pill pill-green">Unread</span>}
                  <span className="text-[10px] text-ink-400">{formatDateTime(row.createdAt)}</span>
                </div>
                <p className="mt-1 text-[12.5px] font-semibold text-ink-950">{row.title}</p>
                {row.body && <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-600">{row.body}</p>}
              </div>
              <div className="flex items-center gap-1.5">
                {row.link && <Link href={row.link} className="btn btn-secondary btn-sm">Open</Link>}
                {!row.isRead && (
                  <ActionForm action={acknowledgeNotificationAction}>
                    <input type="hidden" name="notificationId" value={row.id} />
                    <SubmitButton size="sm" variant="ghost">Dismiss</SubmitButton>
                  </ActionForm>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
      <p className="mt-3 text-[10px] leading-relaxed text-ink-400">Delivery failures for external channels are shown to administrators in settings. Urgent escalations follow the configured policy; duplicate notifications are suppressed by deduplication keys.</p>
    </div>
  );
}
