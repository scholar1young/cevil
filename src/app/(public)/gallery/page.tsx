import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { galleryItems, media } from "@/db/schema";
import { GalleryGrid } from "@/components/public-forms";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Public activity gallery" };

export default async function GalleryPage() {
  const items = await db
    .select({ id: galleryItems.id, title: galleryItems.title, caption: galleryItems.caption, imageUrl: galleryItems.imageUrl, externalUrl: media.externalUrl, capturedAt: galleryItems.capturedAt })
    .from(galleryItems)
    .leftJoin(media, eq(media.id, galleryItems.mediaId))
    .where(eq(galleryItems.isPublic, true))
    .orderBy(desc(galleryItems.capturedAt));

  return (
    <div className="wrap py-10">
      <p className="eyebrow">Public activities</p>
      <h1 className="mt-2 font-display text-3xl text-forest-950">Approved activity gallery</h1>
      <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-ink-600">
        Photographs approved for public release by the Public Information Office. Images containing identifiable residents are only
        published with appropriate consent.
      </p>
      <div className="mt-6">
        <GalleryGrid
          items={items.map((item) => ({ id: item.id, title: item.title, caption: item.caption, imageUrl: item.externalUrl ?? item.imageUrl }))}
        />
      </div>
      <p className="mt-5 text-[10.5px] leading-relaxed text-ink-400">
        Demonstration imagery is used in this environment. Approve photographs with care and avoid publishing identifiable children or
        private locations. Cevil records capture and upload times where supplied but does not verify that an image is unaltered.
        {items[0]?.capturedAt ? ` Most recent activity: ${formatDate(items[0].capturedAt)}.` : ""}
      </p>
    </div>
  );
}
