import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { announcements, galleryItems, media, surveyResponses, surveyQuestions, surveys, users } from "@/db/schema";
import { can, guardPage } from "@/lib/auth";
import { formatDate } from "@/lib/utils";
import { humanize } from "@/lib/constants";
import { EmptyState, PageHeader, StatusPill } from "@/components/ui";
import { AnnouncementForm, AnnouncementStatusForm, GalleryToggleForm, SurveyCreateForm, SurveyStatusForm } from "@/components/forms";
import { Modal } from "@/components/interactive";

export const dynamic = "force-dynamic";
export const metadata = { title: "Public information" };

export default async function AnnouncementsAdminPage() {
  const user = await guardPage("announcements.draft");
  const [rows, gallery, surveyRows, questionRows, responseRows] = await Promise.all([
    db.select({ announcement: announcements, author: users.name }).from(announcements).leftJoin(users, eq(users.id, announcements.authorId)).orderBy(desc(announcements.createdAt)),
    db.select({ item: galleryItems, externalUrl: media.externalUrl }).from(galleryItems).leftJoin(media, eq(media.id, galleryItems.mediaId)).orderBy(desc(galleryItems.capturedAt)).limit(12),
    db.select().from(surveys).orderBy(desc(surveys.createdAt)),
    db.select().from(surveyQuestions),
    db.select({ id: surveyResponses.id, surveyId: surveyResponses.surveyId }).from(surveyResponses),
  ]);
  const canPublish = can(user, "announcements.publish");
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow="Public communication"
        title="Public information"
        description={canPublish ? "Draft, approve and publish official content. Publishing is recorded in the audit trail." : "Prepare drafts for approval. Public content is only released by an authorised publisher."}
        actions={<Modal trigger={<span className="btn btn-primary btn-sm">New announcement</span>} title="Prepare an announcement" description="Drafts are not public. Submit for approval or publish if your role permits." wide><AnnouncementForm canPublish={canPublish} /></Modal>}
      />
      <div className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
        <section className="card">
          <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Announcements</h2>
          <ul className="divide-y divide-ink-950/8">
            {rows.length === 0 && <li className="p-4"><EmptyState compact title="No announcements yet" description="Create a draft to begin." /></li>}
            {rows.map(({ announcement, author }) => (
              <li key={announcement.id} className="px-3.5 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusPill status={announcement.status} />
                      <span className="pill pill-neutral">{humanize(announcement.category)}</span>
                      {announcement.featured && <span className="pill pill-amber">Featured</span>}
                    </div>
                    <p className="mt-1.5 text-[12.5px] font-semibold text-ink-950">{announcement.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-ink-600">{announcement.excerpt}</p>
                    <p className="mt-1 text-[10.5px] text-ink-400">{author ?? "—"} · created {formatDate(announcement.createdAt)}{announcement.publishedAt ? ` · published ${formatDate(announcement.publishedAt)}` : ""}</p>
                  </div>
                  {announcement.status === "published" && <Link href={`/announcements/${announcement.slug}`} className="text-[10.5px] font-semibold text-forest-800 underline">View public</Link>}
                </div>
                {canPublish && <div className="mt-2"><AnnouncementStatusForm announcementId={announcement.id} status={announcement.status} /></div>}
              </li>
            ))}
          </ul>
        </section>
        <div className="space-y-3">
          <section className="card">
            <h2 className="border-b border-ink-950/8 px-3.5 py-2.5 text-[12.5px] font-semibold text-ink-900">Activity gallery approvals</h2>
            <ul className="divide-y divide-ink-950/8">
              {gallery.map(({ item, externalUrl }) => (
                <li key={item.id} className="flex items-center gap-2.5 px-3.5 py-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={externalUrl ?? item.imageUrl ?? "/icon.svg"} alt={item.title} className="size-10 rounded-sm border border-ink-950/10 object-cover" />
                  <div className="min-w-0 flex-1"><p className="truncate text-[11.5px] font-medium text-ink-900">{item.title}</p><p className="text-[10px] text-ink-500">{item.isPublic ? "Public" : "Not published"}</p></div>
                  <GalleryToggleForm galleryItemId={item.id} isPublic={item.isPublic} />
                </li>
              ))}
            </ul>
            <p className="px-3.5 py-2 text-[10px] leading-relaxed text-ink-400">Only approve images that respect privacy: avoid identifiable children and private locations without consent.</p>
          </section>
          <section className="card p-3.5">
            <h2 className="mb-2 text-[12.5px] font-semibold text-ink-900">Community consultations</h2>
            <ul className="mb-3 space-y-1.5">
              {surveyRows.map((survey) => (
                <li key={survey.id} className="rounded-sm border border-ink-950/10 px-2 py-1.5">
                  <div className="flex items-center justify-between gap-1.5"><p className="truncate text-[11.5px] font-medium text-ink-900">{survey.title}</p><StatusPill status={survey.status} /></div>
                  <p className="mt-0.5 text-[10px] text-ink-500">{questionRows.filter((question) => question.surveyId === survey.id).length} questions · {responseRows.filter((response) => response.surveyId === survey.id).length} responses</p>
                  <div className="mt-1 flex items-center gap-2"><SurveyStatusForm surveyId={survey.id} status={survey.status} /><Link href={`/surveys/${survey.slug}`} className="text-[10px] font-semibold text-forest-800 underline">Preview</Link></div>
                </li>
              ))}
              {surveyRows.length === 0 && <li className="text-[11px] text-ink-500">No consultations created.</li>}
            </ul>
            <SurveyCreateForm />
          </section>
        </div>
      </div>
    </div>
  );
}
