
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { fieldReports, media } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import {
  canAccessFieldReport,
  canAccessProject,
} from "@/lib/scope";
import { roleCan } from "@/lib/rbac";
import { createDownloadUrl } from "@/lib/r2";

const UUID = /^\d+$/;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id: rawId } = await context.params;

  if (!UUID.test(rawId)) {
    return new Response("Not found", { status: 404 });
  }

  const id = Number(rawId);

  const rows = await db
    .select()
    .from(media)
    .where(eq(media.id, id))
    .limit(1);

  const record = rows[0];

  if (!record) {
    return new Response("Not found", { status: 404 });
  }

  const isPublic =
    record.visibility === "public" &&
    record.approvalStatus === "approved";

  if (!isPublic) {
    const user = await getCurrentUser();

    if (!user) {
      return new Response("Unauthorised", { status: 401 });
    }

    let allowed = false;

    if (record.ownerType === "project" && record.ownerId) {
      allowed =
        roleCan(user.role, "projects.view") &&
        (await canAccessProject(user, record.ownerId));
    } else if (
      record.ownerType === "field_report" &&
      record.ownerId
    ) {
      const reportRows = await db
  .select({
    id: fieldReports.id,
    wardId: fieldReports.wardId,
    submittedById: fieldReports.submittedById,
    projectId: fieldReports.projectId,
  })
        .from(fieldReports)
        .where(eq(fieldReports.id, record.ownerId))
        .limit(1);

      const report = reportRows[0];

      if (report) {
        allowed = await canAccessFieldReport(user, report);
      }
    } else {
      allowed = roleCan(user.role, "gallery.manage");
    }

    if (!allowed) {
      return new Response("Forbidden", { status: 403 });
    }
  }

  if (record.externalUrl) {
    return Response.redirect(record.externalUrl, 302);
  }

  // R2-backed media.
  if (record.storageKey && !record.data) {
    try {
      const downloadUrl = await createDownloadUrl(
        record.storageKey,
        300,
      );

      return Response.redirect(downloadUrl, 302);
    } catch (error) {
      console.error("R2 media download error:", error);

      return new Response("Media temporarily unavailable", {
        status: 503,
      });
    }
  }

  // Legacy Base64-backed media.
  if (record.data) {
    const buffer = Buffer.from(record.data, "base64");

    return new Response(new Uint8Array(buffer), {
      headers: {
        "content-type": record.mimeType,
        "content-length": String(buffer.byteLength),
        "cache-control": isPublic
          ? "public, max-age=3600"
          : "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  }

  return new Response("Not found", { status: 404 });
}
