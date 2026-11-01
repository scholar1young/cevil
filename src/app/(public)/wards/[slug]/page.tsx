import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, gte } from "drizzle-orm";
import { not } from "drizzle-orm";
import { CalendarDays, MapPin } from "lucide-react";
import { db } from "@/db";
import { events, galleryItems, media, projects, wards } from "@/db/schema";
import { StatusPill } from "@/components/ui";
import { formatDate } from "@/lib/utils";
import { humanize } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function PublicWardPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const wardRows = await db.select().from(wards).where(and(eq(wards.slug, slug), eq(wards.isPublic, true))).limit(1);
  const ward = wardRows[0];
  if (!ward) notFound();

  const [wardProjects, wardEvents, wardPhotos] = await Promise.all([
    db.select({ id: projects.id, title: projects.title, status: projects.status, category: projects.category, publicSummary: projects.publicSummary, updatedAt: projects.updatedAt }).from(projects).where(and(eq(projects.wardId, ward.id), eq(projects.isPublic, true))).orderBy(asc(projects.title)),
    db.select({ id: events.id, title: events.title, startsAt: events.startsAt, venue: events.venue }).from(events).where(and(eq(events.wardId, ward.id), eq(events.visibility, "public"), gte(events.startsAt, new Date()))).orderBy(asc(events.startsAt)).limit(4),
    db.select({ id: galleryItems.id, title: galleryItems.title, externalUrl: media.externalUrl, imageUrl: galleryItems.imageUrl }).from(galleryItems).leftJoin(media, eq(media.id, galleryItems.mediaId)).where(and(eq(galleryItems.wardId, ward.id), eq(galleryItems.isPublic, true))).limit(4),
  ]);

  return (
    <div className="wrap py-10">
      <p className="eyebrow">Ward profile</p>
      <h1 className="mt-2 font-display text-3xl text-forest-950">{ward.name}</h1>
      <p className="mt-2 flex items-center gap-1.5 text-[12px] text-ink-500"><MapPin className="size-3.5 text-forest-700" aria-hidden /> {ward.code ?? "Ward identifier not published"}</p>
      <p className="mt-3 max-w-2xl text-[13.5px] leading-relaxed text-ink-700">{ward.description ?? "The council has not published a description for this ward."}</p>
      <div className="mt-7 grid gap-5 lg:grid-cols-[1.4fr_0.6fr]">
        <section className="card">
          <div className="border-b border-ink-950/8 px-4 py-3"><h2 className="text-sm font-semibold text-ink-950">Published projects in this ward</h2></div>
          <ul className="divide-y divide-ink-950/8">
            {wardProjects.length === 0 && <li className="px-4 py-6 text-xs text-ink-500">No projects in this ward have been published yet.</li>}
            {wardProjects.map((project) => (
              <li key={project.id} className="px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/projects/${project.id}`} className="text-[12.5px] font-semibold text-ink-900 hover:text-forest-800 hover:underline underline-offset-2">{project.title}</Link>
                  <StatusPill status={project.status} />
                </div>
                <p className="mt-1 text-[11.5px] text-ink-500">{humanize(project.category)} · Updated {formatDate(project.updatedAt)}</p>
                {project.publicSummary && <p className="mt-1 text-[11.5px] leading-relaxed text-ink-600">{project.publicSummary}</p>}
              </li>
            ))}
          </ul>
        </section>
        <aside className="space-y-3">
          <section className="card p-4">
            <h2 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-950"><CalendarDays className="size-3.5 text-forest-700" aria-hidden /> Upcoming public events</h2>
            <ul className="mt-2 space-y-2">
              {wardEvents.length === 0 && <li className="text-[11.5px] text-ink-500">No public events scheduled.</li>}
              {wardEvents.map((event) => (
                <li key={event.id}><p className="text-[12px] font-medium text-ink-900">{event.title}</p><p className="text-[10.5px] text-ink-500">{formatDate(event.startsAt)} · {event.venue ?? "Venue to be confirmed"}</p></li>
              ))}
            </ul>
          </section>
          <section className="card p-4">
            <h2 className="text-[12.5px] font-semibold text-ink-950">Approved activity photographs</h2>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {wardPhotos.length === 0 && <p className="col-span-2 text-[11.5px] text-ink-500">No approved photographs for this ward.</p>}
              {wardPhotos.map((photo) => (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img key={photo.id} src={photo.externalUrl ?? photo.imageUrl ?? "/icon.svg"} alt={photo.title} className="aspect-[4/3] w-full rounded-sm border border-ink-950/10 object-cover" loading="lazy" />
              ))}
            </div>
          </section>
          <Link href="/report-issue" className="btn btn-primary w-full">Report a problem in this ward</Link>
        </aside>
      </div>
    </div>
  );
}
