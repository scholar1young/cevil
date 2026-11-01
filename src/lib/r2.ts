import "server-only";

import {
  S3Client,
  HeadObjectCommand,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
} from "@aws-sdk/client-s3";

import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const accountId = process.env.R2_ACCOUNT_ID;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
const bucketName = process.env.R2_BUCKET_NAME;

if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
  throw new Error("Cloudflare R2 environment variables are incomplete.");
}

export const r2 = new S3Client({
  region: process.env.R2_REGION || "auto",
  endpoint:
    process.env.R2_ENDPOINT ||
    `https://${accountId}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId,
    secretAccessKey,
  },
});

export const R2_BUCKET = bucketName;
export const MULTIPART_PART_SIZE = 10 * 1024 * 1024;

export async function createUploadUrl(key: string, contentType: string) {
  const command = new PutObjectCommand({
    Bucket: R2_BUCKET,
    Key: key,
    ContentType: contentType,
  });

  return getSignedUrl(r2, command, { expiresIn: 600 });
}

export async function createDownloadUrl(key: string, expiresIn = 300) {
  const command = new GetObjectCommand({
    Bucket: R2_BUCKET,
    Key: key,
  });

  return getSignedUrl(r2, command, { expiresIn });
}

export async function deleteR2Object(key: string) {
  await r2.send(
    new DeleteObjectCommand({
      Bucket: R2_BUCKET,
      Key: key,
    }),
  );
}

export async function startMultipartUpload(
  key: string,
  contentType: string,
) {
  const result = await r2.send(
    new CreateMultipartUploadCommand({
      Bucket: R2_BUCKET,
      Key: key,
      ContentType: contentType,
    }),
  );

  if (!result.UploadId) {
    throw new Error("R2 did not return a multipart upload ID.");
  }

  return result.UploadId;
}

export async function createMultipartPartUrl(
  key: string,
  uploadId: string,
  partNumber: number,
) {
  if (!Number.isInteger(partNumber) || partNumber < 1 || partNumber > 10000) {
    throw new Error("Invalid multipart part number.");
  }

  const command = new UploadPartCommand({
    Bucket: R2_BUCKET,
    Key: key,
    UploadId: uploadId,
    PartNumber: partNumber,
  });

  return getSignedUrl(r2, command, { expiresIn: 600 });
}

export async function completeMultipartUpload(
  key: string,
  uploadId: string,
  parts: { PartNumber: number; ETag: string }[],
) {
  if (!parts.length) {
    throw new Error("No uploaded parts were provided.");
  }

  const sortedParts = [...parts].sort(
    (a, b) => a.PartNumber - b.PartNumber,
  );

  return r2.send(
    new CompleteMultipartUploadCommand({
      Bucket: R2_BUCKET,
      Key: key,
      UploadId: uploadId,
      MultipartUpload: {
        Parts: sortedParts,
      },
    }),
  );
}

export async function abortMultipartUpload(
  key: string,
  uploadId: string,
) {
  await r2.send(
    new AbortMultipartUploadCommand({
      Bucket: R2_BUCKET,
      Key: key,
      UploadId: uploadId,
    }),
  );
}

export async function checkR2Connection() {
  await r2.send(new HeadBucketCommand({ Bucket: R2_BUCKET }));
  return true;
}
export async function headR2Object(key: string) {
  const result = await r2.send(
    new HeadObjectCommand({
      Bucket: R2_BUCKET,
      Key: key,
    }),
  );

  return {
    sizeBytes: result.ContentLength ?? 0,
    contentType: result.ContentType ?? "",
  };
}