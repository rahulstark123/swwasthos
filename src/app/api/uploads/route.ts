import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { workspaceIdForUser } from "@/lib/workspace";
import { can, viewerFor } from "@/lib/staff-data";
import { deleteObject, encryptDocument, objectKey, publicUrl, putObject, safeFileName, sniffType } from "@/lib/storage";
import { compressAvatar, compressDocumentImage, packFile, type Compressed } from "@/lib/compress";

const NO_STORE = { "Cache-Control": "no-store" };

const AVATAR_TYPES = ["image/png", "image/jpeg", "image/webp"];
const DOCUMENT_TYPES = ["image/png", "image/jpeg", "application/pdf"];
// Raw upload limit. The server shrinks a profile picture to a 512 px WebP (tens of KB) before storing it.
const AVATAR_MAX = 10 * 1024 * 1024;
const DOCUMENT_MAX = 10 * 1024 * 1024;
const DOCUMENT_KINDS = ["LAB_REPORT", "IMAGING", "REFERRAL_LETTER", "PRESCRIPTION", "OTHER"] as const;

/**
 * POST /api/uploads (multipart form)
 * - kind=avatar: the signed-in person's profile picture. Public, because it is shown on screen.
 * - kind=document, patientId, documentKind: a file for a patient. Private, read only through signed links.
 * The real file type is checked from the file's bytes, not from its name.
 */
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });

  const workspaceId = await workspaceIdForUser(user.id);
  if (workspaceId === null) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });

  const form = await request.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Send the file as a form upload." }, { status: 400, headers: NO_STORE });

  const file = form.get("file");
  const kind = String(form.get("kind") ?? "");
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "Choose a file to upload." }, { status: 400, headers: NO_STORE });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const real = sniffType(bytes);

  if (kind === "avatar") {
    if (file.size > AVATAR_MAX) return NextResponse.json({ error: "Profile pictures must be under 10 MB." }, { status: 400, headers: NO_STORE });
    if (!real || !AVATAR_TYPES.includes(real)) return NextResponse.json({ error: "Profile pictures must be a PNG, JPEG or WebP image." }, { status: 400, headers: NO_STORE });

    let avatar: Compressed;
    try {
      avatar = await compressAvatar(bytes);
    } catch {
      return NextResponse.json({ error: "That image could not be read. Try a different photo." }, { status: 400, headers: NO_STORE });
    }
    const path = `public/avatars/${user.id}/${randomUUID()}.${avatar.ext}`;
    const key = objectKey(path);
    await putObject(key, avatar.bytes, avatar.type);

    const previous = await db.profile.findUnique({ where: { id: user.id }, select: { avatarPath: true } });
    await db.profile.update({ where: { id: user.id }, data: { avatarPath: key } });
    if (previous?.avatarPath) await deleteObject(previous.avatarPath).catch(() => undefined);

    return NextResponse.json({ url: publicUrl(key) }, { status: 201, headers: NO_STORE });
  }

  if (kind === "document") {
    const viewer = await viewerFor(user.id);
    if (!viewer || !can(viewer, "patients")) {
      return NextResponse.json({ error: "Your role cannot add patient documents." }, { status: 403, headers: NO_STORE });
    }
    const patientId = String(form.get("patientId") ?? "");
    const documentKind = String(form.get("documentKind") ?? "OTHER");
    if (!/^[0-9a-f-]{36}$/i.test(patientId)) return NextResponse.json({ error: "Choose the patient this file belongs to." }, { status: 400, headers: NO_STORE });
    if (!(DOCUMENT_KINDS as readonly string[]).includes(documentKind)) return NextResponse.json({ error: "Choose what kind of document this is." }, { status: 400, headers: NO_STORE });
    if (file.size > DOCUMENT_MAX) return NextResponse.json({ error: "Documents must be under 10 MB." }, { status: 400, headers: NO_STORE });
    if (!real || !DOCUMENT_TYPES.includes(real)) return NextResponse.json({ error: "Documents must be a PDF, PNG or JPEG file." }, { status: 400, headers: NO_STORE });

    const patient = await db.patient.findFirst({ where: { id: patientId, workspaceId }, select: { id: true } });
    if (!patient) return NextResponse.json({ error: "That patient is not part of this clinic." }, { status: 404, headers: NO_STORE });

    // Compressed first: images are resized and re-encoded, PDFs are gzipped (lossless). Then encrypted.
    let stored: Compressed;
    if (real === "application/pdf") {
      stored = { bytes: packFile(bytes), type: real, ext: "pdf" };
    } else {
      try {
        stored = await compressDocumentImage(bytes, real);
      } catch {
        return NextResponse.json({ error: "That image could not be read. Try a different file." }, { status: 400, headers: NO_STORE });
      }
    }

    const baseName = safeFileName(file.name).replace(/\.[^.]+$/, "") || "document";
    const name = `${baseName}.${stored.ext}`;
    const fileId = randomUUID();
    const path = `workspaces/${workspaceId}/patients/${patientId}/documents/${fileId}-${name}`;
    const key = objectKey(path);
    // Encrypted before it leaves the server. The stored type is the real one, kept in the database.
    await putObject(key, encryptDocument(stored.bytes), "application/octet-stream");

    const document = await db.document.create({
      data: {
        workspaceId,
        patientId,
        kind: documentKind as (typeof DOCUMENT_KINDS)[number],
        name,
        storagePath: key,
        sizeBytes: stored.bytes.length,
        mimeType: stored.type,
        uploadedById: user.id,
      },
      select: { id: true, name: true, kind: true, sizeBytes: true, mimeType: true, createdAt: true },
    });
    return NextResponse.json({ ...document, createdAt: document.createdAt.toISOString() }, { status: 201, headers: NO_STORE });
  }

  return NextResponse.json({ error: "Unknown upload type." }, { status: 400, headers: NO_STORE });
}
