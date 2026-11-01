import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export type MediaUploadTicket = {
  userId: number;
  key: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadId: string | null;
  expires: number;
};

function getSecret() {
  const secret = process.env.MEDIA_SIGNING_SECRET;
  if (!secret) {
    throw new Error("MEDIA_SIGNING_SECRET is not configured.");
  }
  return secret;
}

export function createMediaUploadTicket(payload: MediaUploadTicket) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");

  return `${encoded}.${signature}`;
}

export function verifyMediaUploadTicket(
  ticket: string,
): MediaUploadTicket | null {
  try {
    const [encoded, suppliedSignature, ...extra] = ticket.split(".");
    if (!encoded || !suppliedSignature || extra.length) return null;

    const expectedSignature = createHmac("sha256", getSecret())
      .update(encoded)
      .digest("base64url");

    const supplied = Buffer.from(suppliedSignature);
    const expected = Buffer.from(expectedSignature);

    if (
      supplied.length !== expected.length ||
      !timingSafeEqual(supplied, expected)
    ) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as MediaUploadTicket;

    if (
      !Number.isSafeInteger(payload.userId) ||
      payload.userId <= 0 ||
      typeof payload.key !== "string" ||
      !payload.key.startsWith(`field-reports/${payload.userId}/`) ||
      typeof payload.mimeType !== "string" ||
      typeof payload.fileName !== "string" ||
payload.fileName.length < 1 ||
payload.fileName.length > 255 ||
      !Number.isSafeInteger(payload.sizeBytes) ||
      payload.sizeBytes <= 0 ||
      !Number.isSafeInteger(payload.expires) ||
      payload.expires < Math.floor(Date.now() / 1000) ||
      !(
        payload.uploadId === null ||
        typeof payload.uploadId === "string"
      )
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}
