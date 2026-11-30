import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

/**
 * File storage on Cloudflare R2 (S3-compatible). Two kinds of file:
 * - public: profile pictures. Served from the public bucket URL, so anyone with the link can see them.
 * - private: documents, reports and anything about a patient. Encrypted before storage, and opened only
 *   through the signed-in API after the server has checked the person may see it.
 */

function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Add the Cloudflare R2 settings to .env.local (see .env.example).`);
  return value;
}

let client: S3Client | null = null;

function s3(): S3Client {
  if (!client) {
    client = new S3Client({
      region: process.env.S3_REGION || "auto",
      endpoint: setting("S3_ENDPOINT"),
      credentials: {
        accessKeyId: setting("S3_ACCESS_KEY_ID"),
        secretAccessKey: setting("S3_SECRET_ACCESS_KEY"),
      },
      forcePathStyle: true,
    });
  }
  return client;
}

const bucket = () => setting("S3_BUCKET_NAME");
const prefix = () => (process.env.S3_STORAGE_PREFIX || "swwasthos").replace(/^\/+|\/+$/g, "");

/** Full object key inside the bucket, e.g. swwasthos/public/avatars/<profile>/<file>. */
export function objectKey(path: string): string {
  return `${prefix()}/${path.replace(/^\/+/, "")}`;
}

/** Public URL for a file in the public area. Only for files that are safe to show to anyone with the link. */
export function publicUrl(key: string): string {
  return `${setting("S3_PUBLIC_BASE_URL").replace(/\/+$/, "")}/${key}`;
}

export async function putObject(key: string, body: Uint8Array, contentType: string): Promise<void> {
  await s3().send(
    new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "private, max-age=0",
    }),
  );
}

/**
 * Private files are encrypted before they leave the server (AES-256-GCM). The bucket has a public address,
 * so anyone who finds a private file would otherwise be able to read it. Only this server holds the key.
 * Layout of the stored bytes: 12-byte IV, 16-byte auth tag, then the ciphertext.
 */
function documentKey(): Buffer {
  const key = Buffer.from(setting("DOCUMENT_ENCRYPTION_KEY"), "base64");
  if (key.length !== 32) throw new Error("DOCUMENT_ENCRYPTION_KEY must be 32 random bytes, base64 encoded.");
  return key;
}

export function encryptDocument(plain: Uint8Array): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", documentKey(), iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

export function decryptDocument(stored: Uint8Array): Buffer {
  const data = Buffer.from(stored);
  const decipher = createDecipheriv("aes-256-gcm", documentKey(), data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]);
}

export async function getObjectBytes(key: string): Promise<Uint8Array> {
  const out = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
  const bytes = await out.Body?.transformToByteArray();
  if (!bytes) throw new Error("The file is empty or missing.");
  return bytes;
}

export async function deleteObject(key: string): Promise<void> {
  await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}

/**
 * Checks the first bytes of a file, so a renamed file cannot pass as an image or a PDF.
 * Returns the real type, or null if it is not one of the accepted types.
 */
export function sniffType(bytes: Uint8Array): "image/png" | "image/jpeg" | "image/webp" | "application/pdf" | null {
  const starts = (sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  return null;
}

/** A file name that is safe to store: no folders, no odd characters, short. */
export function safeFileName(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9._ -]/g, "_").replace(/\s+/g, " ").trim();
  return (cleaned || "file").slice(0, 120);
}
