import { getCurrentUser, rateLimit } from "@/lib/auth";
import { roleCan } from "@/lib/rbac";
import {
  createUploadUrl,
  startMultipartUpload,
  createMultipartPartUrl,
  MULTIPART_PART_SIZE,
} from "@/lib/r2";
import { createMediaUploadTicket } from "@/lib/media-upload-ticket";
import { randomToken } from "@/lib/utils";

export const runtime = "nodejs";

const MAX_IMAGE_BYTES = 2_500_000;
const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
const MAX_FILE_NAME_LENGTH = 120;
const TICKET_TTL_SECONDS = 30 * 60;



export async function POST(request: Request) {
  const user = await getCurrentUser();

  if (!user) {
    return Response.json(
      { ok: false, message: "Your session has expired. Sign in again." },
      { status: 401 },
    );
  }

  if (!roleCan(user.role, "reports.create")) {
    return Response.json(
      { ok: false, message: "Your role cannot upload field-report evidence." },
      { status: 403 },
    );
  }

  const limit = await rateLimit("media-upload-init", String(user.id), 20, 3600);
  if (!limit.allowed) {
    return Response.json(
      { ok: false, message: "Upload limit reached. Try again later." },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;

  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json(
      { ok: false, message: "Invalid upload request." },
      { status: 400 },
    );
  }

  const fileName =
    typeof body.fileName === "string"
      ? body.fileName.trim().slice(0, MAX_FILE_NAME_LENGTH)
      : "attachment";

  const mimeType =
    typeof body.mimeType === "string"
      ? body.mimeType.trim().toLowerCase()
      : "";

  const sizeBytes = Number(body.sizeBytes);

  if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0) {
    return Response.json(
      { ok: false, message: "The file size is invalid." },
      { status: 400 },
    );
  }

  const isImage = mimeType.startsWith("image/");
  const isVideo = mimeType.startsWith("video/");

  if (!isImage && !isVideo) {
    return Response.json(
      { ok: false, message: "Only image and video files are supported." },
      { status: 400 },
    );
  }

  if (isImage && sizeBytes > MAX_IMAGE_BYTES) {
    return Response.json(
      { ok: false, message: "Images must be no larger than 2.5MB." },
      { status: 413 },
    );
  }

  if (isVideo && sizeBytes > MAX_VIDEO_BYTES) {
    return Response.json(
      { ok: false, message: "Videos must be no larger than 200MB." },
      { status: 413 },
    );
  }

  const key = `field-reports/${user.id}/${randomToken(16)}`;
  const expires = Math.floor(Date.now() / 1000) + TICKET_TTL_SECONDS;

  if (isImage) {
    const uploadUrl = await createUploadUrl(key, mimeType);

    const ticket = createMediaUploadTicket({
      userId: user.id,
      key,
      mimeType,
      fileName,
      sizeBytes,
      uploadId: null,
      expires,
    });

    return Response.json({
      ok: true,
      method: "PUT",
      key,
      uploadUrl,
      ticket,
      expires,
    });
  }

  const uploadId = await startMultipartUpload(key, mimeType);
  const partCount = Math.ceil(sizeBytes / MULTIPART_PART_SIZE);

  try {
    const parts = await Promise.all(
      Array.from({ length: partCount }, async (_, index) => ({
        partNumber: index + 1,
        uploadUrl: await createMultipartPartUrl(
          key,
          uploadId,
          index + 1,
        ),
      })),
    );

    const ticket = createMediaUploadTicket({
      userId: user.id,
      key,
      mimeType,
      sizeBytes,
      fileName,
      uploadId,
      expires,
    });

    return Response.json({
      ok: true,
      method: "MULTIPART",
      key,
      uploadId,
      partSizeBytes: MULTIPART_PART_SIZE,
      parts,
      ticket,
      expires,
    });
  } catch (error) {
    const { abortMultipartUpload } = await import("@/lib/r2");
    await abortMultipartUpload(key, uploadId).catch(() => undefined);
    throw error;
  }
}
