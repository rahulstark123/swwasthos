import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { can, viewerFor } from "@/lib/staff-data";
import { db } from "@/lib/db";
import { decryptDocument, getObjectBytes } from "@/lib/storage";
import { unpackFile } from "@/lib/compress";

const NO_STORE = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /api/documents/[id]: opens a patient document for a signed-in member of the clinic that owns it.
 * The file is decrypted here and sent over the app's own connection. It is never linked publicly.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  if (!UUID.test(id)) return NextResponse.json({ error: "That document could not be found." }, { status: 404, headers: NO_STORE });

  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "patients")) return NextResponse.json({ error: "Your role cannot use patients." }, { status: 403, headers: NO_STORE });
  const workspaceId = viewer.workspaceId;

  const document = await db.document.findFirst({ where: { id, workspaceId }, select: { name: true, mimeType: true, storagePath: true } });
  if (!document) return NextResponse.json({ error: "That document could not be found." }, { status: 404, headers: NO_STORE });

  // Decrypt, then undo the lossless compression applied at upload (older files were stored uncompressed).
  const plain = unpackFile(new Uint8Array(decryptDocument(await getObjectBytes(document.storagePath))));
  return new NextResponse(new Uint8Array(plain), {
    headers: {
      "Content-Type": document.mimeType,
      "Content-Disposition": `inline; filename="${document.name.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
