import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import { CalendarDays, MapPin } from "lucide-react";
import { db } from "@/db";
import { events, wards } from "@/db/schema";
import { formatDate, formatTime } from "@/lib/utils";
import { humanize } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const metadata = { title: "Public events and consultations" };

export default async function EventsPage() {
  const now = new Date();
  const [upcoming, past] = await Promise.all([
    db.select({ id: events.id, title: events.title, description: events.description, startsAt: events.startsAt, venue: events.venue, kind: events.kind, ward: wards.name }).from(events).leftJoin(wards, eq(wards.id, events.wardId)).where(and(eq(events.visibility, "public"), gte(events.startsAt, now))).orderBy(asc(events.startsAt)),
    db.select({ id: events.id, title: events.title, startsAt: events.startsAt, venue: events.venue, kind: events.kind, ward: wards.name }).from(events).leftJoin(wards, eq(wards.id, events.wardId)).where(and(eq(events.visibility, "public"), lt(events.startsAt, now))).orderBy(desc(events.startsAt)).limit(6),
  ]);
  return (
    <div className="wrap py-10">
      <p className="eyebrow">Calendar</p>
      <h1 className="mt-2 font-display text-3xl text-forest-950">Public events and consultations</h1>
      <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-ink-600">
        Approved public meetings, consultations and community events. Internal administrative meetings are not published.
      </p>
      <h2 className="mt-7 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-500">Upcoming</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {upcoming.length === 0 && <p className="rounded-lg border border-dashed border-ink-950/15 px-5 py-10 text-center text-sm text-ink-500 md:col-span-2">No public events are currently scheduled.</p>}
        {upcoming.map((event) => (
          <article key={event.id} className="card p-4">
            <div className="flex items-start gap-3">
              <div className="flex size-12 shrink-0 flex-col items-center justify-center rounded-sm border border-forest-800/15 bg-forest-50">
                <span className="text-[9px] font-semibold uppercase tracking-wide text-forest-700">{new Intl.DateTimeFormat("en-NG", { month: "short" }).format(event.startsAt)}</span>
                <span className="text-base font-semibold leading-none text-forest-900" data-numeric>{new Intl.DateTimeFormat("en-NG", { day: "2-digit" }).format(event.startsAt)}</span>
              </div>
              <div className="min-w-0">
                <span className="pill pill-neutral">{humanize(event.kind)}</span>
                <h3 className="mt-1.5 text-[13.5px] font-semibold text-ink-950">{event.title}</h3>
                <p className="mt-1 line-clamp-3 text-[11.5px] leading-relaxed text-ink-500">{event.description}</p>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-500">
                  <span className="flex items-center gap-1"><CalendarDays className="size-3" aria-hidden /> {formatDate(event.startsAt)} · {formatTime(event.startsAt)}</span>
                  <span className="flex items-center gap-1"><MapPin className="size-3" aria-hidden /> {event.venue ?? "Venue to be confirmed"}{event.ward ? ` · ${event.ward}` : ""}</span>
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>
      <h2 className="mt-8 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-500">Recently held</h2>
      <div className="card mt-3 divide-y divide-ink-950/8">
        {past.length === 0 && <p className="p-4 text-xs text-ink-500">No previous public events recorded.</p>}
        {past.map((event) => (
          <div key={event.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <div><p className="text-[12.5px] font-medium text-ink-900">{event.title}</p><p className="text-[11px] text-ink-500">{event.venue ?? "Venue not recorded"}{event.ward ? ` · ${event.ward}` : ""}</p></div>
            <p className="text-[11px] text-ink-500">{formatDate(event.startsAt)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
