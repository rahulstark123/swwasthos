import "server-only";
import { gunzipSync, gzipSync } from "node:zlib";
import sharp from "sharp";

/**
 * Compression for everything the app stores. Every upload goes through here on the server, whatever the
 * browser already did, so storage stays small for every client.
 *
 * - Images are resized to a sensible maximum and re-encoded. Photos become JPEG (or WebP for profile
 *   pictures); images with transparency stay PNG. Text in scanned reports stays readable.
 * - PDFs and other files are compressed losslessly with gzip before they are encrypted.
 * - If compressing would not make a file smaller, the original is kept.
 */

/** Refuse images with more pixels than this, so a tiny file cannot unpack into a huge one. */
const MAX_INPUT_PIXELS = 60_000_000;

export type Compressed = { bytes: Uint8Array; type: string; ext: string };

const img = (bytes: Uint8Array) => sharp(bytes, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" }).rotate();

/** A profile picture: a 512 x 512 square, WebP. Typically 20 to 60 KB. */
export async function compressAvatar(bytes: Uint8Array): Promise<Compressed> {
  const out = await img(bytes).resize(512, 512, { fit: "cover", position: "attention" }).webp({ quality: 80, effort: 5 }).toBuffer();
  return { bytes: new Uint8Array(out), type: "image/webp", ext: "webp" };
}

/**
 * A photo or scan attached to a patient: at most 2400 px on the long side (enough to read a lab report),
 * JPEG with full colour detail so small text stays sharp, or PNG when the image has transparency.
 */
export async function compressDocumentImage(bytes: Uint8Array, originalType: string): Promise<Compressed> {
  const meta = await img(bytes).metadata();
  const pipeline = img(bytes).resize(2400, 2400, { fit: "inside", withoutEnlargement: true });
  const out = meta.hasAlpha
    ? { bytes: await pipeline.png({ compressionLevel: 9, adaptiveFiltering: true, effort: 8 }).toBuffer(), type: "image/png", ext: "png" }
    : { bytes: await pipeline.jpeg({ quality: 82, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer(), type: "image/jpeg", ext: "jpg" };
  if (out.bytes.length >= bytes.length) {
    return { bytes, type: originalType, ext: originalType === "image/png" ? "png" : "jpg" };
  }
  return { bytes: new Uint8Array(out.bytes), type: out.type, ext: out.ext };
}

const GZIP_MAGIC = [0x1f, 0x8b];

/** Lossless gzip for a PDF or other file, before encryption. Kept as-is when gzip would not help. */
export function packFile(bytes: Uint8Array): Uint8Array {
  const packed = gzipSync(bytes, { level: 9 });
  return packed.length < bytes.length ? new Uint8Array(packed) : bytes;
}

/** Undoes packFile. Files stored before compression, and PDFs or images, never start with the gzip mark. */
export function unpackFile(bytes: Uint8Array): Uint8Array {
  return bytes[0] === GZIP_MAGIC[0] && bytes[1] === GZIP_MAGIC[1] ? new Uint8Array(gunzipSync(bytes)) : bytes;
}

/**
 * A doctor's signature (a data URL): blank margins trimmed, at most 800 px wide, saved as a compact PNG
 * with a small colour palette, which suits ink on paper. Keeps the original if that is smaller.
 */
export async function compressSignature(dataUrl: string): Promise<string> {
  const match = /^data:image\/(png|jpeg);base64,(.+)$/.exec(dataUrl);
  if (!match) return dataUrl;
  const input = Buffer.from(match[2], "base64");
  try {
    const out = await img(input)
      .trim({ threshold: 12 })
      .resize({ width: 800, withoutEnlargement: true })
      .png({ compressionLevel: 9, palette: true, colours: 64, effort: 8 })
      .toBuffer();
    const next = `data:image/png;base64,${out.toString("base64")}`;
    return next.length < dataUrl.length ? next : dataUrl;
  } catch {
    return dataUrl;
  }
}

/**
 * A screenshot of a UPI payment (a data URL): at most 1600 px, JPEG. Screenshots are read for amount and
 * receiver, so the size keeps text legible. Throws if the image cannot be read.
 */
export async function compressPaymentProof(dataUrl: string): Promise<string> {
  const match = /^data:image\/(png|jpeg);base64,(.+)$/.exec(dataUrl);
  if (!match) throw new Error("Not an image.");
  const out = await img(Buffer.from(match[2], "base64"))
    .flatten({ background: "#ffffff" })
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer();
  return `data:image/jpeg;base64,${out.toString("base64")}`;
}

/**
 * A UPI QR code (a data URL): kept sharp, at most 600 px, as a small palette PNG. Throws if the image cannot be read.
 */
export async function compressQr(dataUrl: string): Promise<string> {
  const match = /^data:image\/(png|jpeg);base64,(.+)$/.exec(dataUrl);
  if (!match) throw new Error("Not an image.");
  const out = await img(Buffer.from(match[2], "base64"))
    .resize({ width: 600, height: 600, fit: "inside", withoutEnlargement: true })
    .png({ compressionLevel: 9, palette: true, colours: 32, effort: 8 })
    .toBuffer();
  return `data:image/png;base64,${out.toString("base64")}`;
}
