import Link from "next/link";
import { and, asc, desc, eq, gte, inArray, lte, or, sql } from "drizzle-orm";
import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  Droplets,
  FileText,
  GraduationCap,
  HeartPulse,
  Leaf,
  MapPin,
  MessageSquareWarning,
  Route,
  Search,
  ShieldCheck,
  Waves,
} from "lucide-react";
import { db } from "@/db";
import { announcements, events, galleryItems, media, projectMilestones, projects, wards } from "@/db/schema";
import { getBranding, getPublicPriorities } from "@/lib/settings";
import { formatDate, truncate } from "@/lib/utils";
import { humanize } from "@/lib/constants";
import { StatusPill, Progress, SectionHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

const ICONS: Record<string, typeof Route> = {
  route: Route,
  droplets: Droplets,
  "graduation-cap": GraduationCap,
  "heart-pulse": HeartPulse,
  leaf: Leaf,
  waves: Waves,
};

export default async function PublicHomePage() {
  const [branding, priorities] = await Promise.all([getBranding(), getPublicPriorities()]);
  const now = new Date();

  const publicProjects = await db
    .select({
      id: projects.id,
      title: projects.title,
      slug: projects.slug,
      status: projects.status,
      publicSummary: projects.publicSummary,
      description: projects.description,
      updatedAt: projects.updatedAt,
      category: projects.category,
      wardName: wards.name,
      coverUrl: media.externalUrl,
      coverId: media.id,
      coverAlt: media.altText,
    })
    .from(projects)
    .innerJoin(wards, eq(wards.id, projects.wardId))
    .leftJoin(media, eq(media.id, projects.coverMediaId))
    .where(and(eq(projects.isPublic, true), sql`${projects.status} <> 'cancelled'`))
    .orderBy(desc(projects.updatedAt))
    .limit(6);

  const projectIds = publicProjects.map((project) => project.id);
  const milestoneRows = projectIds.length
    ? await db
        .select({ projectId: projectMilestones.projectId, status: projectMilestones.status })
        .from(projectMilestones)
        .where(inArray(projectMilestones.projectId, projectIds))
    : [];

  const news = await db
    .select()
    .from(announcements)
    .where(and(eq(announcements.status, "published"), lte(announcements.publishAt, now)))
    .orderBy(desc(announcements.featured), desc(announcements.publishAt))
    .limit(4);

  const upcoming = await db
    .select({ id: events.id, title: events.title, startsAt: events.startsAt, venue: events.venue, kind: events.kind, description: events.description })
    .from(events)
    .where(and(eq(events.visibility, "public"), gte(events.startsAt, now)))
    .orderBy(asc(events.startsAt))
    .limit(3);

  const gallery = await db
    .select({ id: galleryItems.id, title: galleryItems.title, caption: galleryItems.caption, imageUrl: galleryItems.imageUrl, mediaId: galleryItems.mediaId, externalUrl: media.externalUrl, category: galleryItems.category })
    .from(galleryItems)
    .leftJoin(media, eq(media.id, galleryItems.mediaId))
    .where(eq(galleryItems.isPublic, true))
    .orderBy(desc(galleryItems.capturedAt))
    .limit(5);

  const wardCount = await db.select({ count: sql<number>`count(*)::int` }).from(wards).where(eq(wards.isPublic, true));
  const completed = publicProjects.filter((project) => project.status === "completed").length;
  const featured = news[0];
  const rest = news.slice(1);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-ink-950/8 bg-sand-50">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_85%_-10%,#e6efe8_0%,transparent_55%)]" aria-hidden />
        <div className="wrap relative grid gap-10 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-16">
          <div className="max-w-xl">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="eyebrow">Official public portal</span>
              <span aria-hidden className="h-3 w-px bg-ink-950/15" />

            </div>
            <h1 className="font-display text-[2.15rem] leading-[1.08] text-forest-950 sm:text-[2.7rem] lg:text-[3rem]">
              Open local government.
              <br />
              <span className="text-forest-700">Visible progress.</span>
            </h1>
            <p className="mt-4 max-w-lg text-[14.5px] leading-relaxed text-ink-700">
              Welcome to the {branding.lgaName}. Follow the development work approved for our communities, read official
              announcements, and report a problem that needs the council&apos;s attention.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Link href="/projects" className="btn btn-primary">
                Explore development projects <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link href="/report-issue" className="btn btn-secondary">
                <MessageSquareWarning className="size-4" aria-hidden /> Report a community problem
              </Link>
            </div>
            <dl className="mt-8 grid max-w-md grid-cols-3 gap-4 border-t border-ink-950/10 pt-5">
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">Published projects</dt>
                <dd className="mt-1 text-2xl font-semibold text-forest-900" data-numeric>
                  {publicProjects.length}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">Verified complete</dt>
                <dd className="mt-1 text-2xl font-semibold text-forest-900" data-numeric>
                  {completed}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-500">Public wards</dt>
                <dd className="mt-1 text-2xl font-semibold text-forest-900" data-numeric>
                  {wardCount[0]?.count ?? 0}
                </dd>
              </div>
            </dl>

          </div>
          <figure className="relative">
            <div className="overflow-hidden rounded-xl border border-ink-950/10 bg-white shadow-[0_18px_40px_-28px_rgba(6,35,26,0.5)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={branding.heroImageUrl}
                alt={branding.heroCaption}
                className="aspect-[4/3] w-full object-cover"
                loading="eager"
              />
              <figcaption className="flex items-start gap-2 border-t border-ink-950/8 px-3.5 py-3 text-[11px] leading-relaxed text-ink-500">
                <MapPin className="mt-0.5 size-3.5 shrink-0 text-forest-700" aria-hidden />
                <span>{branding.heroCaption}</span>
              </figcaption>
            </div>
            <div className="absolute -bottom-4 -left-3 hidden rounded-md border border-forest-800/20 bg-white px-3 py-2 shadow-sm sm:block">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-forest-800">
                <ShieldCheck className="size-3.5" aria-hidden /> Approved for publication
              </p>
              <p className="mt-0.5 text-[10.5px] text-ink-500">Only approved records appear on this portal.</p>
            </div>
          </figure>
        </div>
      </section>

      {/* Priorities */}
      <section className="wrap py-12" aria-labelledby="priorities-heading">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Administration priorities</p>
            <h2 id="priorities-heading" className="mt-1.5 font-display text-2xl text-forest-950">
              What this administration is working on
            </h2>
          </div>
          <p className="max-w-sm text-[11.5px] leading-relaxed text-ink-500">
            Priorities are configured by the administration and shown verbatim. They describe focus areas, not completed outcomes.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {priorities.map((priority) => {
            const Icon = ICONS[priority.icon] ?? Leaf;
            return (
              <article key={priority.id} className="card group p-4 transition-colors hover:border-forest-700/30">
                <span className="grid size-8 place-items-center rounded-sm bg-forest-50 text-forest-800 ring-1 ring-forest-800/10">
                  <Icon className="size-4" aria-hidden />
                </span>
                <h3 className="mt-3 text-[13.5px] font-semibold text-ink-950">{priority.title}</h3>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-500">{priority.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Projects */}
      <section className="border-y border-ink-950/8 bg-white py-12" aria-labelledby="projects-heading">
        <div className="wrap">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Development projects</p>
              <h2 id="projects-heading" className="mt-1.5 font-display text-2xl text-forest-950">
                Work in our communities
              </h2>
            </div>
            <Link href="/projects" className="btn btn-secondary btn-sm">
              All public projects <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
          {publicProjects.length === 0 ? (
            <div className="rounded-lg border border-dashed border-ink-950/15 px-6 py-12 text-center">
              <p className="text-sm font-medium text-ink-800">No projects have been published yet</p>
              <p className="mt-1 text-xs text-ink-500">Approved project information will appear here once released by the council.</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {publicProjects.slice(0, 3).map((project) => {
                const rows = milestoneRows.filter((milestone) => milestone.projectId === project.id);
                const approved = rows.filter((milestone) => ["approved", "completed"].includes(milestone.status)).length;
                const percent = rows.length ? (approved / rows.length) * 100 : project.status === "completed" ? 100 : 0;
                return (
                  <article key={project.id} className="card overflow-hidden">
                    <Link href={`/projects/${project.id}`} className="block focus-visible:outline-none">
                      <div className="relative aspect-[16/10] overflow-hidden bg-sand-200">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={project.coverUrl ?? branding.heroImageUrl}
                          alt={project.coverAlt ?? project.title}
                          className="size-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                          loading="lazy"
                        />
                        <span className="absolute left-2.5 top-2.5">
                          <StatusPill status={project.status} className="bg-white/95 shadow-sm backdrop-blur" />
                        </span>
                      </div>
                      <div className="p-4">
                        <p className="flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-[0.06em] text-forest-700">
                          <MapPin className="size-3" aria-hidden /> {project.wardName} · {humanize(project.category)}
                        </p>
                        <h3 className="mt-1.5 text-[14px] font-semibold leading-snug text-ink-950">{project.title}</h3>
                        <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-ink-500">
                          {project.publicSummary ?? truncate(project.description, 120)}
                        </p>
                        <div className="mt-3">
                          <Progress value={percent} label="Approved milestones" />
                        </div>
                        <p className="mt-2.5 text-[10.5px] text-ink-400">Last updated {formatDate(project.updatedAt)}</p>
                      </div>
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Announcements */}
      <section className="wrap py-12" aria-labelledby="news-heading">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Official announcements</p>
            <h2 id="news-heading" className="mt-1.5 font-display text-2xl text-forest-950">
              Notices from the council
            </h2>
          </div>
          <Link href="/announcements" className="btn btn-secondary btn-sm">
            All announcements <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
        {!featured ? (
          <p className="rounded-lg border border-dashed border-ink-950/15 px-5 py-10 text-center text-sm text-ink-500">
            No announcements have been published yet.
          </p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
            <article className="card overflow-hidden">
              <div className="border-b border-ink-950/8 bg-forest-950 px-5 py-5 text-sand-100">
                <div className="flex items-center justify-between gap-2">
                  <span className="pill border-sand-100/25 bg-sand-100/10 text-sand-100">{humanize(featured.category)}</span>
                  <time className="text-[11px] text-sand-300" dateTime={featured.publishAt?.toISOString()}>
                    {formatDate(featured.publishAt)}
                  </time>
                </div>
                <h3 className="mt-3 font-display text-xl leading-snug">{featured.title}</h3>
                <p className="mt-2 text-[12.5px] leading-relaxed text-sand-300">{featured.excerpt}</p>
                <Link href={`/announcements/${featured.slug}`} className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-sand-50 underline-offset-4 hover:underline">
                  Read the full announcement <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
              <div className="grid grid-cols-2 divide-x divide-ink-950/8 text-[11px]">
                <div className="p-3.5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Issued by</p>
                  <p className="mt-0.5 font-medium text-ink-800">Office of the Chairman</p>
                </div>
                <div className="p-3.5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-400">Status</p>
                  <p className="mt-0.5 font-medium text-forest-800">Approved for publication</p>
                </div>
              </div>
            </article>
            <div className="card divide-y divide-ink-950/8">
              {rest.length === 0 && <p className="p-5 text-xs text-ink-500">More announcements will appear here.</p>}
              {rest.map((item) => (
                <Link key={item.id} href={`/announcements/${item.slug}`} className="group block p-4 transition-colors hover:bg-sand-50">
                  <div className="flex items-center gap-2 text-[10.5px] text-ink-500">
                    <span className="pill pill-neutral">{humanize(item.category)}</span>
                    <time dateTime={item.publishAt?.toISOString()}>{formatDate(item.publishAt)}</time>
                  </div>
                  <h3 className="mt-2 text-[13px] font-semibold leading-snug text-ink-950 group-hover:text-forest-800">{item.title}</h3>
                  <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-ink-500">{item.excerpt}</p>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Services */}
      <section className="border-y border-ink-950/8 bg-forest-950 py-12 text-sand-100" aria-labelledby="services-heading">
        <div className="wrap">
          <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-forest-300">Community services</p>
              <h2 id="services-heading" className="mt-2 font-display text-2xl text-sand-50">
                What do you need today?
              </h2>
              <p className="mt-2 max-w-sm text-[12.5px] leading-relaxed text-sand-300">
                Report a problem in your community, follow up on a report you already submitted, or find the right office.
              </p>
              <Link href="/services" className="btn btn-light mt-5">
                View all public services <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {[
                { href: "/report-issue", icon: MessageSquareWarning, title: "Report a community problem", copy: "Roads, water points, drainage, schools and public facilities." },
                { href: "/track-report", icon: Search, title: "Track a report", copy: "Use your reference number and tracking key to see progress." },
                { href: "/projects", icon: ClipboardList, title: "Explore public projects", copy: "Approved project information with verified progress." },
                { href: "/services", icon: FileText, title: "Service directory", copy: "Office information, opening hours and contacts." },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group rounded-lg border border-sand-100/15 bg-forest-900/60 p-4 transition-colors hover:border-sand-100/30 hover:bg-forest-900"
                >
                  <item.icon className="size-4 text-forest-300" aria-hidden />
                  <p className="mt-2.5 text-[13px] font-semibold text-sand-50">{item.title}</p>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-sand-300">{item.copy}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-forest-300 group-hover:text-sand-50">
                    Continue <ArrowRight className="size-3" aria-hidden />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Gallery + events */}
      <section className="wrap grid gap-8 py-12 lg:grid-cols-[1.25fr_0.75fr]">
        <div>
          <div className="mb-4 flex items-end justify-between gap-2">
            <div>
              <p className="eyebrow">Public activities</p>
              <h2 className="mt-1.5 font-display text-2xl text-forest-950">Recent community engagement</h2>
            </div>
            <Link href="/gallery" className="text-[12px] font-semibold text-forest-800 underline-offset-4 hover:underline">
              Gallery
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {gallery.length === 0 && <p className="col-span-full text-xs text-ink-500">No approved activity photographs yet.</p>}
            {gallery.slice(0, 5).map((item, index) => (
              <figure key={item.id} className={index === 0 ? "col-span-2 row-span-2 sm:col-span-2" : ""}>
                <div className={`overflow-hidden rounded-md border border-ink-950/10 bg-sand-200 ${index === 0 ? "aspect-[16/11]" : "aspect-[4/3]"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.externalUrl ?? branding.heroImageUrl} alt={item.caption ?? item.title} className="size-full object-cover" loading="lazy" />
                </div>
                <figcaption className="mt-1.5 truncate text-[10.5px] text-ink-500">{item.title}</figcaption>
              </figure>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-4 flex items-end justify-between gap-2">
            <div>
              <p className="eyebrow">Upcoming</p>
              <h2 className="mt-1.5 font-display text-2xl text-forest-950">Public events</h2>
            </div>
            <Link href="/events" className="text-[12px] font-semibold text-forest-800 underline-offset-4 hover:underline">
              Calendar
            </Link>
          </div>
          <div className="card divide-y divide-ink-950/8">
            {upcoming.length === 0 && <p className="p-4 text-xs text-ink-500">No public events are currently scheduled.</p>}
            {upcoming.map((event) => (
              <div key={event.id} className="flex gap-3 p-3.5">
                <div className="flex size-11 shrink-0 flex-col items-center justify-center rounded-sm border border-forest-800/15 bg-forest-50">
                  <span className="text-[9px] font-semibold uppercase tracking-wide text-forest-700">
                    {new Intl.DateTimeFormat("en-NG", { month: "short" }).format(event.startsAt)}
                  </span>
                  <span className="text-[15px] font-semibold leading-none text-forest-900" data-numeric>
                    {new Intl.DateTimeFormat("en-NG", { day: "2-digit" }).format(event.startsAt)}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold leading-snug text-ink-950">{event.title}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-[10.5px] text-ink-500">
                    <CalendarDays className="size-3" aria-hidden /> {formatDate(event.startsAt)} · {event.venue ?? "Venue to be confirmed"}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-ink-500">{event.description}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="card mt-3 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-forest-900">
              <ShieldCheck className="size-3.5" aria-hidden /> Your privacy
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-ink-500">
              Personal details you share through the service desk are kept separate from published information. Read our{" "}
              <Link href="/privacy" className="font-medium text-forest-800 underline underline-offset-2">
                privacy notice
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      {/* Feedback strip */}
      <section className="border-t border-ink-950/8 bg-sand-100/70 py-10">
        <div className="wrap flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
          <div>
            <p className="eyebrow">Civic participation</p>
            <h2 className="mt-1.5 font-display text-xl text-forest-950">Help shape the next round of community work</h2>
            <p className="mt-1.5 max-w-2xl text-[12px] leading-relaxed text-ink-500">
              Approved consultations are open to residents. Responses support planning; they are not presented as representative of the whole LGA.
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/surveys" className="btn btn-primary">
              Open consultations
            </Link>
            <Link href="/contact" className="btn btn-secondary">
              Contact the council
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
