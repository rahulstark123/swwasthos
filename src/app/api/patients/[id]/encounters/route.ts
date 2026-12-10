import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { can, viewerFor } from "@/lib/staff-data";
import { db } from "@/lib/db";
import { signEncounter, type SignEncounterInput } from "@/lib/encounter-write";

const NO_STORE = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Body = Record<string, unknown>;
const text = (b: Body, k: string) => (typeof b[k] === "string" ? (b[k] as string) : "");
const num = (b: Body, k: string) => {
  const raw = b[k];
  if (raw === null || raw === undefined || raw === "") return null;
  const n = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(n) ? n : null;
};
const rows = (b: Body, k: string): Record<string, unknown>[] =>
  Array.isArray(b[k]) ? (b[k] as unknown[]).filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null) : [];

/** POST /api/patients/[id]/encounters: a doctor signs a consultation for a patient of their clinic. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });

  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });
  if (!can(viewer, "patients")) return NextResponse.json({ error: "Your role cannot use patients." }, { status: 403, headers: NO_STORE });
  const workspaceId = viewer.workspaceId;
  if (!UUID.test(id)) return NextResponse.json({ error: "That patient could not be found." }, { status: 404, headers: NO_STORE });

  // Only a doctor of this clinic signs a consultation. The signature is their own doctor profile.
  const doctor = await db.doctorProfile.findFirst({
    where: { workspaceId, membership: { profileId: user.id, status: "ACTIVE" } },
    select: { id: true },
  });
  if (!doctor) return NextResponse.json({ error: "Only a doctor of this clinic can sign a consultation." }, { status: 403, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as Body | null;
  if (!body) return NextResponse.json({ error: "Send the consultation as JSON." }, { status: 400, headers: NO_STORE });

  const input: SignEncounterInput = {
    complaint: text(body, "complaint"),
    durationText: text(body, "durationText").trim() || null,
    severity: text(body, "severity").trim() || null,
    history: text(body, "history"),
    examination: text(body, "examination"),
    advice: text(body, "advice"),
    investigations: Array.isArray(body.investigations) ? body.investigations.filter((x): x is string => typeof x === "string") : [],
    followUpOn: text(body, "followUpOn").trim() || null,
    vitals: {
      systolic: num(body, "systolic"),
      diastolic: num(body, "diastolic"),
      pulse: num(body, "pulse"),
      tempF: num(body, "tempF"),
      spo2: num(body, "spo2"),
      weightKg: num(body, "weightKg"),
      heightCm: num(body, "heightCm"),
    },
    diagnoses: rows(body, "diagnoses").map((d) => ({ code: String(d.code ?? ""), label: String(d.label ?? "") })),
    medicines: rows(body, "medicines").map((m) => ({
      name: String(m.name ?? ""),
      strength: String(m.strength ?? ""),
      frequency: String(m.frequency ?? ""),
      duration: String(m.duration ?? ""),
      note: String(m.note ?? ""),
      continued: m.continued === true,
    })),
    language: text(body, "language"),
    instructions: text(body, "instructions"),
  };

  const result = await signEncounter(workspaceId, id, doctor.id, input);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  return NextResponse.json({ id: result.id, signedAt: result.signedAt }, { status: 201, headers: NO_STORE });
}
