
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  fieldReports,
  media,
  projectMilestones,
  projects,
  users,
  wardAssignments,
} from "@/db/schema";
import { audit, getCurrentUser, notify, rateLimit } from "@/lib/auth";
import { roleCan } from "@/lib/rbac";
import { canAccessWard } from "@/lib/scope";
import { reference, randomToken } from "@/lib/utils";
import { REPORT_CATEGORIES } from "@/lib/constants";
import { headR2Object } from "@/lib/r2";
import { verifyMediaUploadTicket } from "@/lib/media-upload-ticket";

type IncomingMedia = {
  fileName?: string;
  mimeType?: string;
  dataUrl?: string;
  capturedAt?: string;
};

type IncomingUploadedMedia = {
  ticket?: string;
  capturedAt?: string;
};

type PreparedMedia = {
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  kind: "image" | "video";
  data: string | null;
  capturedAt: Date | null;
};

const MAX_IMAGE_BYTES = 2_500_000;
const MAX_LEGACY_VIDEO_BYTES = 8_000_000;
const MAX_R2_VIDEO_BYTES = 200 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const ALLOWED_VIDEO_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

function decodeDataUrl(dataUrl: string) {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);

  if (!match) return null;

  return {
    mimeType: match[1].toLowerCase(),
    base64: match[2],
    bytes: Math.floor((match[2].length * 3) / 4),
  };
}

function parseCapturedAt(value?: string) {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

export async function POST(request: Request) {
  const user = await getCurrentUser();

  if (!user) {
    return Response.json(
      {
        ok: false,
        message:
          "Session expired. Sign in again — queued reports stay on this device.",
      },
      { status: 401 },
    );
  }

  if (!roleCan(user.role, "reports.create")) {
    return Response.json(
      { ok: false, message: "Your role cannot submit field reports." },
      { status: 403 },
    );
  }

  const limit = await rateLimit(
    "field-report",
    String(user.id),
    40,
    3600,
  );

  if (!limit.allowed) {
    return Response.json(
      { ok: false, message: "Submission limit reached. Try again later." },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;

  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json(
      { ok: false, message: "Malformed submission." },
      { status: 400 },
    );
  }

  const clientUuid =
    typeof body.clientUuid === "string"
      ? body.clientUuid.slice(0, 80)
      : "";

  const title =
    typeof body.title === "string" ? body.title.trim() : "";

  const description =
    typeof body.description === "string"
      ? body.description.trim()
      : "";

  const category =
    typeof body.category === "string" ? body.category : "";

  const wardId = Number(body.wardId);

  const priority = [
    "low",
    "normal",
    "high",
    "urgent",
  ].includes(String(body.priority))
    ? String(body.priority)
    : "normal";

  const eventAt = body.eventAt
    ? new Date(String(body.eventAt))
    : new Date();

  const lat =
    body.lat === null || body.lat === undefined || body.lat === ""
      ? null
      : Number(body.lat);

  const lng =
    body.lng === null || body.lng === undefined || body.lng === ""
      ? null
      : Number(body.lng);

  const projectId =
    body.projectId === null ||
    body.projectId === undefined ||
    body.projectId === ""
      ? null
      : Number(body.projectId);

  const milestoneId =
    body.milestoneId === null ||
    body.milestoneId === undefined ||
    body.milestoneId === ""
      ? null
      : Number(body.milestoneId);

  const recommendedAction =
    typeof body.recommendedAction === "string"
      ? body.recommendedAction.trim()
      : null;

  const mediaNote =
    typeof body.mediaNote === "string"
      ? body.mediaNote.trim()
      : null;

  const incomingMedia = Array.isArray(body.media)
    ? (body.media as IncomingMedia[])
    : [];

  const incomingUploadedMedia = Array.isArray(body.uploadedMedia)
    ? (body.uploadedMedia as IncomingUploadedMedia[])
    : [];

  if (!clientUuid) {
    return Response.json(
      { ok: false, message: "Missing submission identifier." },
      { status: 400 },
    );
  }

  if (title.length < 4) {
    return Response.json(
      { ok: false, message: "A report title is required." },
      { status: 400 },
    );
  }

  if (description.length < 15) {
    return Response.json(
      {
        ok: false,
        message: "Describe what you observed (at least 15 characters).",
      },
      { status: 400 },
    );
  }

  if (
    !REPORT_CATEGORIES.includes(
      category as (typeof REPORT_CATEGORIES)[number],
    )
  ) {
    return Response.json(
      { ok: false, message: "Choose a report category." },
      { status: 400 },
    );
  }

  if (!Number.isSafeInteger(wardId) || !canAccessWard(user, wardId)) {
    return Response.json(
      {
        ok: false,
        message: "That ward is outside your authorised territory.",
      },
      { status: 403 },
    );
  }

  if (Number.isNaN(eventAt.getTime())) {
    return Response.json(
      { ok: false, message: "The event date is invalid." },
      { status: 400 },
    );
  }

  if (
    (lat !== null && !Number.isFinite(lat)) ||
    (lng !== null && !Number.isFinite(lng))
  ) {
    return Response.json(
      { ok: false, message: "Coordinates could not be read." },
      { status: 400 },
    );
  }

  if (
    (projectId !== null &&
      (!Number.isSafeInteger(projectId) || projectId <= 0)) ||
    (milestoneId !== null &&
      (!Number.isSafeInteger(milestoneId) || milestoneId <= 0))
  ) {
    return Response.json(
      { ok: false, message: "The linked project or milestone is invalid." },
      { status: 400 },
    );
  }

  if (
    incomingMedia.length + incomingUploadedMedia.length > 5
  ) {
    return Response.json(
      { ok: false, message: "A report can contain at most five attachments." },
      { status: 400 },
    );
  }

  const existing = await db
    .select({
      ref: fieldReports.ref,
      id: fieldReports.id,
    })
    .from(fieldReports)
    .where(eq(fieldReports.clientUuid, clientUuid))
    .limit(1);

  if (existing[0]) {
    return Response.json({
      ok: true,
      duplicate: true,
      ref: existing[0].ref,
      id: existing[0].id,
      message: "This report was already received.",
    });
  }

  if (projectId !== null) {
    const projectRows = await db
      .select({
        id: projects.id,
        wardId: projects.wardId,
      })
      .from(projects)
      .where(eq(projects.id, projectId))
      .limit(1);

    if (
      !projectRows[0] ||
      !canAccessWard(user, projectRows[0].wardId)
    ) {
      return Response.json(
        {
          ok: false,
          message: "The linked project is not in your scope.",
        },
        { status: 403 },
      );
    }
  }

  if (milestoneId !== null) {
    if (projectId === null) {
      return Response.json(
        {
          ok: false,
          message: "A milestone must be linked to its project.",
        },
        { status: 400 },
      );
    }

    const milestoneRows = await db
      .select({
        id: projectMilestones.id,
        projectId: projectMilestones.projectId,
      })
      .from(projectMilestones)
      .where(eq(projectMilestones.id, milestoneId))
      .limit(1);

    if (
      !milestoneRows[0] ||
      milestoneRows[0].projectId !== projectId
    ) {
      return Response.json(
        {
          ok: false,
          message: "That milestone does not belong to the selected project.",
        },
        { status: 400 },
      );
    }
  }

  // Prepare legacy Base64 attachments.
  const preparedMedia: PreparedMedia[] = [];

  for (const item of incomingMedia) {
    if (!item?.dataUrl) {
      return Response.json(
        { ok: false, message: "An offline attachment is missing its file data." },
        { status: 400 },
      );
    }

    const decoded = decodeDataUrl(item.dataUrl);

    if (!decoded) {
      return Response.json(
        {
          ok: false,
          message: "One of the attachments is not a valid file.",
        },
        { status: 400 },
      );
    }

    const isVideo = ALLOWED_VIDEO_TYPES.has(decoded.mimeType);
    const isImage = ALLOWED_IMAGE_TYPES.has(decoded.mimeType);

    if (!isVideo && !isImage) {
      return Response.json(
        {
          ok: false,
          message: "Only JPEG, PNG, WebP images and supported videos can be attached.",
        },
        { status: 400 },
      );
    }

    if (isVideo && decoded.bytes > MAX_LEGACY_VIDEO_BYTES) {
      return Response.json(
        {
          ok: false,
          message:
            "This older offline video exceeds the 8MB limit. Remove it and submit the text report, or record a shorter clip.",
        },
        { status: 413 },
      );
    }

    if (isImage && decoded.bytes > MAX_IMAGE_BYTES) {
      return Response.json(
        {
          ok: false,
          message:
            "An image is too large after compression. Remove it and try again.",
        },
        { status: 413 },
      );
    }

    preparedMedia.push({
      storageKey: `reports/pending/${randomToken(16)}`,
      fileName: (item.fileName ?? "attachment").slice(0, 120),
      mimeType: decoded.mimeType,
      sizeBytes: decoded.bytes,
      kind: isVideo ? "video" : "image",
      data: decoded.base64,
      capturedAt: parseCapturedAt(item.capturedAt),
    });
  }

  // Verify new R2 attachments before creating the report.
  const seenKeys = new Set<string>();

  for (const item of incomingUploadedMedia) {
    if (typeof item?.ticket !== "string" || !item.ticket) {
      return Response.json(
        { ok: false, message: "An R2 attachment is missing its upload ticket." },
        { status: 400 },
      );
    }

    const payload = verifyMediaUploadTicket(item.ticket);

    if (!payload || payload.userId !== user.id) {
      return Response.json(
        {
          ok: false,
          message: "An attachment upload ticket is invalid or expired. Upload it again.",
        },
        { status: 403 },
      );
    }

    if (seenKeys.has(payload.key)) {
      return Response.json(
        { ok: false, message: "The same uploaded attachment was supplied more than once." },
        { status: 400 },
      );
    }

    seenKeys.add(payload.key);

    const isImage = ALLOWED_IMAGE_TYPES.has(payload.mimeType);
    const isVideo = ALLOWED_VIDEO_TYPES.has(payload.mimeType);

    if (!isImage && !isVideo) {
      return Response.json(
        { ok: false, message: "An uploaded attachment has an unsupported file type." },
        { status: 400 },
      );
    }

    if (
      (isImage && payload.sizeBytes > MAX_IMAGE_BYTES) ||
      (isVideo && payload.sizeBytes > MAX_R2_VIDEO_BYTES)
    ) {
      return Response.json(
        { ok: false, message: "An uploaded attachment exceeds the allowed file size." },
        { status: 413 },
      );
    }

    let storedObject: Awaited<ReturnType<typeof headR2Object>>;

    try {
      storedObject = await headR2Object(payload.key);
    } catch {
      return Response.json(
        {
          ok: false,
          message: "An uploaded attachment could not be found in storage. Upload it again.",
        },
        { status: 422 },
      );
    }

    if (
      storedObject.sizeBytes !== payload.sizeBytes ||
      storedObject.contentType !== payload.mimeType
    ) {
      return Response.json(
        {
          ok: false,
          message: "An uploaded attachment failed storage verification.",
        },
        { status: 422 },
      );
    }

    preparedMedia.push({
      storageKey: payload.key,
      fileName: payload.fileName,
      mimeType: payload.mimeType,
      sizeBytes: payload.sizeBytes,
      kind: isVideo ? "video" : "image",
      data: null,
      capturedAt: parseCapturedAt(item.capturedAt),
    });
  }

  const ref = reference("CEV/FR");

  const [report] = await db
    .insert(fieldReports)
    .values({
      ref,
      clientUuid,
      category,
      title,
      description,
      wardId,
      projectId,
      milestoneId,
      submittedById: user.id,
      eventAt,
      lat,
      lng,
      priority: priority as "low" | "normal" | "high" | "urgent",
      status: "submitted",
      recommendedAction: recommendedAction || null,
      mediaNote: mediaNote || null,
      syncedAt: new Date(),
    })
    .returning({ id: fieldReports.id });

  if (preparedMedia.length) {
    await db.insert(media).values(
      preparedMedia.map((item) => ({
        storageKey:
          item.data !== null
            ? `reports/${report.id}/${randomToken(8)}`
            : item.storageKey,
        fileName: item.fileName,
        mimeType: item.mimeType,
        sizeBytes: item.sizeBytes,
        kind: item.kind,
        data: item.data,
        visibility: "private" as const,
        approvalStatus: "pending" as const,
        ownerType: "field_report" as const,
        ownerId: report.id,
        uploadedById: user.id,
        capturedAt: item.capturedAt,
      })),
    );
  }

  if (milestoneId !== null) {
    await db
      .update(projectMilestones)
      .set({
        status: "awaiting_inspection",
        submittedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(projectMilestones.id, milestoneId));
  }

  const managers = await db
    .select({ id: users.id })
    .from(wardAssignments)
    .innerJoin(users, eq(users.id, wardAssignments.userId))
    .where(eq(wardAssignments.wardId, wardId));

  for (const manager of managers) {
    await notify(manager.id, {
      title: `Field report submitted: ${title}`,
      body: `${ref} — submitted by ${user.name}. Review the evidence and recommended action.`,
      kind: priority === "urgent" ? "urgent" : "review",
      link: `/app/field-reports/${report.id}`,
      dedupeKey: `field-report-${report.id}-${manager.id}`,
    });
  }

  await audit(user, "report.submit", "field_report", report.id, {
    ref,
    wardId,
    media: preparedMedia.length,
    priority,
  });

  return Response.json({
    ok: true,
    ref,
    id: report.id,
    serverTime: new Date().toISOString(),
    message: "Report received by the server.",
  });
}
