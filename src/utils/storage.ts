import crypto from "node:crypto";
import path from "node:path";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { AppError } from "./response";

export type StorageScope = "public" | "private";

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const PRIVATE_URL_TTL_SECONDS = 15 * 60; // 15 minutes (NFR-SEC-02)

const LOCAL_UPLOAD_DIR = process.env.VERCEL
  ? path.resolve("/tmp", "uploads")
  : path.resolve(process.cwd(), "uploads");
const SIGNING_SECRET =
  process.env.JWT_SECRET || "default_super_secret_jwt_key_min_32_characters";

/**
 * Checks whether S3-compatible credentials are genuinely configured (non-placeholder).
 */
export function isS3Configured(): boolean {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3?.trim();
  const accessKey = process.env.AWS_ACCESS_KEY_ID?.trim();
  const secretKey = process.env.AWS_SECRET_ACCESS_KEY?.trim();

  if (!endpoint || !accessKey || !secretKey) return false;
  if (
    secretKey.includes("•") ||
    secretKey === "your_secret_access_key" ||
    accessKey === "your_access_key_id"
  ) {
    return false;
  }
  return true;
}

function getS3Client(): S3Client {
  return new S3Client({
    region: process.env.AWS_REGION || "ap-southeast-1",
    endpoint: process.env.AWS_ENDPOINT_URL_S3,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
    },
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
}

function getBucketName(scope: StorageScope): string {
  if (scope === "public") {
    return process.env.S3_PUBLIC_BUCKET || "item-images";
  }
  return process.env.S3_PRIVATE_BUCKET || "security-claims";
}

function sanitizeFileName(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase().replace(/[^a-z0-9.]/g, "");
  const base = path
    .basename(fileName, path.extname(fileName))
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-")
    .slice(0, 40);
  const id = crypto.randomUUID();
  return `${base || "file"}-${id}${ext || ".jpg"}`;
}

function signToken(payload: string): string {
  return crypto
    .createHmac("sha256", SIGNING_SECRET)
    .update(payload)
    .digest("hex");
}

export function verifySignedLocalToken(
  payload: string,
  expiresAt: number,
  sig: string
): boolean {
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
    return false;
  }
  const expected = signToken(`${payload}:${expiresAt}`);
  if (expected.length !== sig.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
}

export interface PresignedUploadResult {
  mode: "s3" | "local";
  method: "PUT";
  uploadUrl: string;
  fileUrl: string;
  publicUrl: string;
  key: string;
  scope: StorageScope;
  expiresInSeconds: number;
}

/**
 * Generates a presigned upload URL (S3-compatible when configured, or signed local endpoint in dev).
 */
export async function createPresignedUpload(params: {
  fileName: string;
  contentType: string;
  scope: StorageScope;
  folder: string;
  baseUrl: string;
}): Promise<PresignedUploadResult> {
  const { fileName, contentType, scope, folder, baseUrl } = params;

  if (!ALLOWED_IMAGE_MIME_TYPES.includes(contentType as any)) {
    throw new AppError(
      400,
      "Tipe file tidak didukung. Hanya JPEG, PNG, atau WEBP yang diizinkan."
    );
  }

  const safeName = sanitizeFileName(fileName);
  const key = `${folder}/${safeName}`;

  if (isS3Configured()) {
    const s3 = getS3Client();
    const bucket = getBucketName(scope);
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(s3, command, {
      expiresIn: PRIVATE_URL_TTL_SECONDS,
    });

    const endpointBase = (process.env.AWS_ENDPOINT_URL_S3 || "").replace(/\/$/, "");
    const fileUrl =
      scope === "public"
        ? `${endpointBase}/${bucket}/${key}`
        : `s3://${bucket}/${key}`;

    return {
      mode: "s3",
      method: "PUT",
      uploadUrl,
      fileUrl,
      publicUrl: fileUrl,
      key,
      scope,
      expiresInSeconds: PRIVATE_URL_TTL_SECONDS,
    };
  }

  // Local signed upload fallback for development
  const expiresAt = Date.now() + PRIVATE_URL_TTL_SECONDS * 1000;
  const sig = signToken(`upload:${scope}:${key}:${expiresAt}`);
  const cleanBase = baseUrl.replace(/\/$/, "");

  const uploadUrl = `${cleanBase}/api/uploads/local?scope=${scope}&key=${encodeURIComponent(
    key
  )}&expires=${expiresAt}&sig=${sig}`;

  const fileUrl =
    scope === "public"
      ? `${cleanBase}/api/uploads/public/${encodeURIComponent(key)}`
      : `local://private/${key}`;

  return {
    mode: "local",
    method: "PUT",
    uploadUrl,
    fileUrl,
    publicUrl: fileUrl,
    key,
    scope,
    expiresInSeconds: PRIVATE_URL_TTL_SECONDS,
  };
}

/**
 * Generates a short-lived read URL (<= 15 minutes) for private BAST/KTM files (NFR-SEC-02).
 */
export async function createPrivateReadUrl(
  storedRef: string | null,
  baseUrl: string
): Promise<string | null> {
  if (!storedRef) return null;

  if (storedRef.startsWith("http://") || storedRef.startsWith("https://")) {
    return storedRef;
  }

  if (storedRef.startsWith("s3://") && isS3Configured()) {
    const withoutScheme = storedRef.slice(5);
    const slashIdx = withoutScheme.indexOf("/");
    if (slashIdx === -1) return null;
    const bucket = withoutScheme.slice(0, slashIdx);
    const key = withoutScheme.slice(slashIdx + 1);
    const s3 = getS3Client();
    const command = new GetObjectCommand({ Bucket: bucket, Key: key });
    return getSignedUrl(s3, command, { expiresIn: PRIVATE_URL_TTL_SECONDS });
  }

  if (storedRef.startsWith("local://private/")) {
    const key = storedRef.slice("local://private/".length);
    const expiresAt = Date.now() + PRIVATE_URL_TTL_SECONDS * 1000;
    const sig = signToken(`read:private:${key}:${expiresAt}`);
    const cleanBase = baseUrl.replace(/\/$/, "");
    return `${cleanBase}/api/uploads/private/${encodeURIComponent(
      key
    )}?expires=${expiresAt}&sig=${sig}`;
  }

  return storedRef;
}

/**
 * Saves an uploaded file buffer to local storage safely (preventing path traversal).
 */
export async function saveLocalUpload(
  scope: StorageScope,
  key: string,
  data: ArrayBuffer | Uint8Array
): Promise<string> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bytes.byteLength === 0) {
    throw new AppError(400, "File unggahan kosong.");
  }
  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new AppError(400, "Ukuran file melebihi batas maksimal 5 MB.");
  }

  const normalizedKey = path.posix.normalize(key).replace(/^(\.\.\/)+/, "");
  const scopeDir = path.resolve(LOCAL_UPLOAD_DIR, scope);
  const fullPath = path.resolve(scopeDir, normalizedKey);

  if (!fullPath.startsWith(scopeDir + path.sep)) {
    throw new AppError(400, "Path file tidak valid.");
  }

  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, bytes);
  return fullPath;
}

/**
 * Reads a stored local file safely.
 */
export async function readLocalUpload(
  scope: StorageScope,
  key: string
): Promise<{ buffer: Buffer; contentType: string }> {
  const normalizedKey = path.posix.normalize(key).replace(/^(\.\.\/)+/, "");
  const scopeDir = path.resolve(LOCAL_UPLOAD_DIR, scope);
  const fullPath = path.resolve(scopeDir, normalizedKey);

  if (!fullPath.startsWith(scopeDir + path.sep)) {
    throw new AppError(400, "Path file tidak valid.");
  }

  try {
    const buffer = await readFile(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const contentType =
      ext === ".png"
        ? "image/png"
        : ext === ".webp"
          ? "image/webp"
          : "image/jpeg";
    return { buffer, contentType };
  } catch {
    throw new AppError(404, "Berkas tidak ditemukan.");
  }
}
