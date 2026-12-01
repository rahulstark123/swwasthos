"use client";

/**
 * Shrinks a photo in the browser before it is uploaded, so a 5 MB phone photo goes up as a few hundred KB.
 * The server compresses again whatever arrives; this step only saves upload time and mobile data.
 * Falls back to the original file if the browser cannot decode it or the result is not smaller.
 */
export async function compressImageFile(
  file: File,
  opts: { maxEdge: number; type: "image/webp" | "image/jpeg" | "image/png"; quality?: number },
): Promise<File> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || typeof createImageBitmap !== "function") return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, opts.maxEdge / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, opts.type, opts.quality ?? 0.85));
    if (!blob || blob.size >= file.size) return file;
    const ext = opts.type === "image/webp" ? "webp" : opts.type === "image/png" ? "png" : "jpg";
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + `.${ext}`, { type: opts.type });
  } catch {
    return file;
  }
}

/** Reads a file as a data URL (for signatures, which are stored as images in the profile). */
export function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
