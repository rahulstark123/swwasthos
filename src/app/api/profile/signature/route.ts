import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { clearSignature, setSignature } from "@/lib/profile-data";
import { SIGNATURE_PATTERN, validSignature } from "@/lib/profile-form";
import { compressSignature } from "@/lib/compress";

const NO_STORE = { "Cache-Control": "no-store" };
/** Largest signature image accepted before compression (as a data URL, about 3 MB of image). */
const RAW_SIGNATURE_MAX = 4_000_000;

/** PUT /api/profile/signature: save a drawn or uploaded signature. Doctors only. */
export async function PUT(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as { method?: unknown; image?: unknown } | null;
  const method = body?.method === "DRAWN" || body?.method === "UPLOADED" ? body.method : null;
  const image = typeof body?.image === "string" ? body.image : "";
  if (!method || !image) return NextResponse.json({ error: "Send the signature image and how it was made." }, { status: 400, headers: NO_STORE });

  if (!SIGNATURE_PATTERN.test(image)) {
    const problem = "The signature must be a PNG or JPEG image.";
    return NextResponse.json({ error: problem, fieldErrors: { signature: problem } }, { status: 400, headers: NO_STORE });
  }
  if (image.length > RAW_SIGNATURE_MAX) {
    const problem = "That image is too large. Use one under 3 MB.";
    return NextResponse.json({ error: problem, fieldErrors: { signature: problem } }, { status: 400, headers: NO_STORE });
  }

  // Trimmed, resized and saved as a small PNG before it is stored with the profile.
  const compact = await compressSignature(image);
  const problem = validSignature(compact);
  if (problem) return NextResponse.json({ error: problem, fieldErrors: { signature: problem } }, { status: 400, headers: NO_STORE });

  const saved = await setSignature(user.id, method, compact);
  if (!saved) return NextResponse.json({ error: "Only doctors can add a signature." }, { status: 403, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

/** DELETE /api/profile/signature: remove the saved signature. */
export async function DELETE() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const removed = await clearSignature(user.id);
  if (!removed) return NextResponse.json({ error: "Only doctors can add a signature." }, { status: 403, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
