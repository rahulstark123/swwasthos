import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { areaForPath, type AssistantArea } from "@/lib/assistant/questions";
import { askAssistant, askTyped, assistantMenu } from "@/lib/assistant/run";

const NO_STORE = { "Cache-Control": "no-store" };
const AREAS: AssistantArea[] = ["dashboard", "patients", "queue", "appointments", "billing", "reports", "general"];

/**
 * GET /api/assistant?area=: the questions this person can ask on a page, their cost, and the credits left.
 * Also accepts a page address in ?path= and works out the area from it.
 */
export async function GET(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });

  const params = request.nextUrl.searchParams;
  const requested = params.get("area") as AssistantArea | null;
  const area: AssistantArea = requested && AREAS.includes(requested) ? requested : areaForPath(params.get("path") ?? "");
  return NextResponse.json(await assistantMenu(viewer.workspaceId, viewer.permissions, area), { headers: NO_STORE });
}

/** POST /api/assistant { questionId }: answers one predefined question and charges the credits. */
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });
  const viewer = await viewerFor(user.id);
  if (!viewer) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as { questionId?: unknown; text?: unknown } | null;
  const questionId = typeof body?.questionId === "string" ? body.questionId : "";
  const typed = typeof body?.text === "string" ? body.text : "";
  if (!questionId && !typed.trim()) {
    return NextResponse.json({ error: "Choose a question from the list, or type one." }, { status: 400, headers: NO_STORE });
  }

  // A question picked from the list, or a typed one that is matched to a list item first.
  const context = { workspaceId: viewer.workspaceId, profileId: viewer.profileId, permissions: viewer.permissions };
  const result = questionId ? await askAssistant({ ...context, questionId }) : await askTyped({ ...context, text: typed });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.httpStatus, headers: NO_STORE });
  return NextResponse.json(
    {
      answer: result.answer,
      creditsUsed: result.creditsUsed,
      reused: result.reused,
      matched: result.matched,
      balance: result.status.balance,
      allowance: result.status.allowance,
      unlimited: result.status.unlimited,
      resetsOn: result.status.resetsOn,
    },
    { headers: NO_STORE },
  );
}
