import { getCurrentUser, rateLimit } from "@/lib/auth";
import { roleCan } from "@/lib/rbac";
import {
  abortMultipartUpload,
  completeMultipartUpload,
  deleteR2Object,
  headR2Object,
} from "@/lib/r2";
import { verifyMediaUploadTicket } from "@/lib/media-upload-ticket";

export const runtime = "nodejs";

type UploadedPart = {
  PartNumber: number;
  ETag: string;
};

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

  const limit = await rateLimit(
    "media-upload-complete",
    String(user.id),
    30,
    3600,
  );

  if (!limit.allowed) {
    return Response.json(
      { ok: false, message: "Upload verification limit reached." },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;

  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json(
      { ok: false, message: "Invalid completion request." },
      { status: 400 },
    );
  }

  const ticket =
    typeof body.ticket === "string" ? body.ticket : "";

  const payload = verifyMediaUploadTicket(ticket);

  if (!payload || payload.userId !== user.id) {
    return Response.json(
      { ok: false, message: "The upload ticket is invalid or expired." },
      { status: 403 },
    );
  }

  try {
    if (payload.uploadId !== null) {
      if (!Array.isArray(body.parts)) {
        return Response.json(
          { ok: false, message: "Multipart upload parts are missing." },
          { status: 400 },
        );
      }

      const parts = body.parts as UploadedPart[];
      const expectedPartCount = Math.ceil(
        payload.sizeBytes / (10 * 1024 * 1024),
      );

      if (
        parts.length !== expectedPartCount ||
        parts.some(
          (part, index) =>
            !Number.isInteger(part.PartNumber) ||
            part.PartNumber !== index + 1 ||
            typeof part.ETag !== "string" ||
            !part.ETag.trim(),
        )
      ) {
        return Response.json(
          { ok: false, message: "The uploaded parts are invalid." },
          { status: 400 },
        );
      }

      await completeMultipartUpload(
        payload.key,
        payload.uploadId,
        parts,
      );
    }

    const storedObject = await headR2Object(payload.key);

    if (
      storedObject.sizeBytes !== payload.sizeBytes ||
      storedObject.contentType !== payload.mimeType
    ) {
      await deleteR2Object(payload.key).catch(() => undefined);

      return Response.json(
        { ok: false, message: "The uploaded file failed verification." },
        { status: 422 },
      );
    }

    return Response.json({
      ok: true,
      key: payload.key,
      fileName: payload.fileName,
      sizeBytes: storedObject.sizeBytes,
      mimeType: storedObject.contentType,
      ticket,
    });
  } catch (error) {
    if (payload.uploadId) {
      await abortMultipartUpload(
        payload.key,
        payload.uploadId,
      ).catch(() => undefined);
    }

    console.error("Media upload completion failed:", error);

    return Response.json(
      { ok: false, message: "We could not verify this upload. Please try again." },
      { status: 500 },
    );
  }
}