import { asc, desc, eq, gte, lt } from "drizzle-orm";
import { CalendarDays } from "lucide-react";
import { db } from "@/db";
import { eventActionItems, events, users, wards } from "@/db/schema";
import { guardPage } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/utils";
import { humanize } from "@/lib/constants";
import { EmptyState, PageHeader } from "@/components/ui";
import { ActionItemForm, EventCreateForm } from "@/components/forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Meetings and events" };

export default async function CalendarPage() {
  const user = await guardPage("calendar.view");
  const now = new Date();
  const [upcoming, past, wardRows, staff, actionItems] = await Promise.all([
    db.select({ event: events, organizer: users.name, wardName: wards.name }).from(events).leftJoin(users, eq(users.id, events.organizerId)).leftJoin(wards, eq(wards.id, events.wardId)).where(gte(events.startsAt, now)).orderBy(asc(events.startsAt)),
    db.select({ event: events, wardName: wards.name }).from(events).leftJoin(wards, eq(wards.id, events.wardId)).where(lt(events.startsAt, now)).orderBy(desc(events.startsAt)).limit(8),
    db.select({ id: wards.id, name: wards.name }).from(wards).orderBy(wards.name),
    db.select({ id: users.id, name: users.name }).from(users).orderBy(users.name),
    db.select({ item: eventActionItems, eventTitle: events.title, assignee: users.name }).from(eventActionItems).leftJoin(events, eq(events.id, eventActionItems.eventId)).leftJoin(users, eq(users.id, eventActionItems.assigneeId)).where(eq(eventActionItems.status, "open")).orderBy(asc(eventActionItems.dueAt)).limit(10),
  ]);
  const canManage = ["chairman", "chief_of_staff", "ward_manager", "information_officer"].includes(user.role);

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHeader eyebrow="Official calendar" title="Meetings and events" description="Administrative meetings, inspections, community engagements and public consultations. Public events are published to the portal." />
      <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="space-y-3">
          <section className="card">
            <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Upcoming activity</h2>
            <ul className="divide-y divide-ink-950/8">
              {upcoming.length === 0 && <li className="p-4"><EmptyState compact title="Nothing scheduled" description="Add an official activity to begin coordinating." /></li>}
              {upcoming.map(({ event, organizer, wardName }) => (
                <li key={event.id} className="flex items-start gap-3 px-3.5 py-3">
                  <div className="flex size-11 shrink-0 flex-col items-center justify-center rounded-sm border border-forest-800/15 bg-forest-50">
                    <span className="text-[9px] font-semibold uppercase text-forest-700">{new Intl.DateTimeFormat("en-NG", { month: "short" }).format(event.startsAt)}</span>
                    <span className="text-[15px] font-semibold leading-none text-forest-900" data-numeric>{new Intl.DateTimeFormat("en-NG", { day: "2-digit" }).format(event.startsAt)}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={event.visibility === "public" ? "pill pill-green" : "pill pill-neutral"}>{event.visibility === "public" ? "Public" : "Internal"}</span>
                      <span className="pill pill-neutral">{humanize(event.kind)}</span>
                    </div>
                    <p className="mt-1 text-[12.5px] font-semibold text-ink-950">{event.title}</p>
                    <p className="text-[10.5px] text-ink-500">{formatDateTime(event.startsAt)} · {event.venue ?? "Venue not set"}{wardName ? ` · ${wardName}` : ""} · organiser {organizer ?? "—"}</p>
                    {event.description && <p className="mt-0.5 text-[11px] leading-relaxed text-ink-600">{event.description}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section className="card">
            <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Recently held</h2>
            <ul className="divide-y divide-ink-950/8">
              {past.map(({ event, wardName }) => (
                <li key={event.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <div><p className="text-[12px] font-medium text-ink-900">{event.title}</p><p className="text-[10.5px] text-ink-500">{formatDate(event.startsAt)}{wardName ? ` · ${wardName}` : ""}</p></div>
                  <span className="pill pill-neutral">{humanize(event.kind)}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="card">
            <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Open action items</h2>
            <ul className="divide-y divide-ink-950/8">
              {actionItems.length === 0 && <li className="px-3.5 py-4 text-[11.5px] text-ink-500">No open meeting action items.</li>}
              {actionItems.map(({ item, eventTitle, assignee }) => (
                <li key={item.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <div><p className="text-[12px] font-medium text-ink-900">{item.title}</p><p className="text-[10.5px] text-ink-500">{eventTitle ?? "Meeting"} · {assignee ?? "Unassigned"} · due {formatDate(item.dueAt)}</p></div>
                  {item.taskId && <span className="pill pill-green">Tracked task</span>}
                </li>
              ))}
            </ul>
          </section>
        </div>
        <aside className="space-y-3">
          {canManage && (
            <>
              <section className="card p-3.5">
                <h2 className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-900"><CalendarDays className="size-3.5 text-forest-700" aria-hidden /> Schedule activity</h2>
                <EventCreateForm wards={wardRows} />
              </section>
              <section className="card p-3.5">
                <h2 className="mb-2 text-[12.5px] font-semibold text-ink-900">Record meeting action item</h2>
                <ActionItemForm events={upcoming.map(({ event }) => ({ id: event.id, title: event.title }))} staff={staff} />
              </section>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
