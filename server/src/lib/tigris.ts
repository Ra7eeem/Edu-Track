/**
 * Tigris (S3-compatible) upload/delete helpers.
 *
 * Rules:
 * - Keys are generated server-side: magazines/{groupId}/{uuid}.{ext}
 * - Allowed: images jpeg/png/webp ≤ 5 MB, videos mp4/webm ≤ 50 MB
 * - Public URL is returned after upload; the client never touches S3 directly
 * - On delete we silently swallow 404 (object already gone)
 * - All six env vars must be present; if any is missing we throw before touching S3
 */

import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { randomUUID } from "crypto";
import path from "path";
import { env } from "../config/env";
import { ApiError } from "../utils/ApiError";

// ─────────────────────────────────────────
// Allowed types
// ─────────────────────────────────────────

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_VIDEO_MIME = new Set(["video/mp4", "video/webm"]);
const IMAGE_MAX = 5 * 1024 * 1024;    // 5 MB
const VIDEO_MAX = 50 * 1024 * 1024;   // 50 MB

export type MediaKind = "image" | "video";

// ─────────────────────────────────────────
// Lazy S3 client — created once per warm instance
// ─────────────────────────────────────────

let _s3: S3Client | null = null;

function getS3Client(): S3Client {
  if (_s3) return _s3;

  assertS3Config();

  _s3 = new S3Client({
    region: env.S3_REGION!,
    endpoint: env.S3_ENDPOINT!,
    forcePathStyle: false,            // Tigris uses virtual-hosted style
    credentials: {
      accessKeyId:     env.S3_ACCESS_KEY_ID!,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
    },
  });

  return _s3;
}

/** Throws ApiError.internal if any S3 env var is missing. */
export function assertS3Config(): void {
  const missing: string[] = [];
  if (!env.S3_ACCESS_KEY_ID)     missing.push("S3_ACCESS_KEY_ID");
  if (!env.S3_SECRET_ACCESS_KEY) missing.push("S3_SECRET_ACCESS_KEY");
  if (!env.S3_ENDPOINT)          missing.push("S3_ENDPOINT");
  if (!env.S3_REGION)            missing.push("S3_REGION");
  if (!env.S3_BUCKET)            missing.push("S3_BUCKET");

  if (missing.length > 0) {
    // Not logged to avoid leaking names in production logs — the error message
    // is returned as a 503 to the editor, not surfaced to students.
    throw new ApiError(
      503,
      "خدمة رفع الملفات غير مهيأة، تواصل مع المشرف",
      "S3_NOT_CONFIGURED"
    );
  }
}

// ─────────────────────────────────────────
// Validate mime + size before upload
// ─────────────────────────────────────────

export function validateMediaFile(
  mimeType: string,
  sizeBytes: number,
  kind: MediaKind
): void {
  if (kind === "image") {
    if (!ALLOWED_IMAGE_MIME.has(mimeType)) {
      throw ApiError.badRequest(
        "نوع الصورة غير مسموح. المسموح: JPEG, PNG, WebP",
        "INVALID_IMAGE_TYPE"
      );
    }
    if (sizeBytes > IMAGE_MAX) {
      throw ApiError.badRequest(
        "حجم الصورة يتجاوز 5 MB",
        "IMAGE_TOO_LARGE"
      );
    }
  } else {
    if (!ALLOWED_VIDEO_MIME.has(mimeType)) {
      throw ApiError.badRequest(
        "نوع الفيديو غير مسموح. المسموح: MP4, WebM",
        "INVALID_VIDEO_TYPE"
      );
    }
    if (sizeBytes > VIDEO_MAX) {
      throw ApiError.badRequest(
        "حجم الفيديو يتجاوز 50 MB",
        "VIDEO_TOO_LARGE"
      );
    }
  }
}

// ─────────────────────────────────────────
// Upload
// ─────────────────────────────────────────

export interface UploadResult {
  storageKey: string;
  publicUrl:  string;
}

/**
 * Upload a buffer to Tigris.
 * Returns the generated storageKey and the public URL.
 * Never stores keys in logs.
 */
export async function uploadMagazineMedia(
  groupId:   string,
  mimeType:  string,
  sizeBytes: number,
  buffer:    Buffer,
  kind:      MediaKind
): Promise<UploadResult> {
  validateMediaFile(mimeType, sizeBytes, kind);

  const ext        = mimeToExt(mimeType);
  const storageKey = `magazines/${groupId}/${randomUUID()}.${ext}`;
  const bucket     = env.S3_BUCKET!;

  await getS3Client().send(
    new PutObjectCommand({
      Bucket:        bucket,
      Key:           storageKey,
      Body:          buffer,
      ContentType:   mimeType,
      ContentLength: sizeBytes,
    })
  );

  // Build public URL from endpoint + bucket + key
  // Tigris format: https://{bucket}.fly.storage.tigris.dev/{key}
  const endpointHost = new URL(env.S3_ENDPOINT!).host;
  const publicUrl    = `https://${bucket}.${endpointHost}/${storageKey}`;

  return { storageKey, publicUrl };
}

// ─────────────────────────────────────────
// Delete
// ─────────────────────────────────────────

/**
 * Delete an object from Tigris.
 * Silently ignores 404 — the caller is responsible for removing the DB record.
 */
export async function deleteMagazineMedia(storageKey: string): Promise<void> {
  assertS3Config();

  try {
    await getS3Client().send(
      new DeleteObjectCommand({
        Bucket: env.S3_BUCKET!,
        Key:    storageKey,
      })
    );
  } catch (err: unknown) {
    // Swallow NoSuchKey — object already deleted
    const code = (err as { Code?: string; $metadata?: { httpStatusCode?: number } }).Code
      ?? (err as { name?: string }).name;
    if (code === "NoSuchKey" || (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404) {
      return;
    }
    throw err;
  }
}

// ─────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────

function mimeToExt(mime: string): string {
  const map: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png":  "png",
    "image/webp": "webp",
    "video/mp4":  "mp4",
    "video/webm": "webm",
  };
  return map[mime] ?? "bin";
}
