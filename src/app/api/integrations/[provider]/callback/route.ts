import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { completeConnection, parseProvider, STATE_COOKIE } from "@/lib/integrations";

const sameValue = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * GET /api/integrations/[provider]/callback: Google or Zoho sends the person back here. The state value
 * must match the one set when they left, which stops another site from attaching its own account.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const raw = (await params).provider;
  const provider = parseProvider(raw);
  const back = (query: string) => {
    const response = NextResponse.redirect(new URL(`/settings/integrations?${query}`, request.nextUrl.origin));
    response.cookies.set(STATE_COOKIE, "", { path: "/api/integrations", maxAge: 0 });
    return response;
  };
  if (!provider) return back("error=unknown");

  const search = request.nextUrl.searchParams;
  if (search.get("error")) return back("error=declined");
  const code = search.get("code") ?? "";
  const state = search.get("state") ?? "";
  const expected = request.cookies.get(STATE_COOKIE)?.value ?? "";
  if (!code || !state || !sameValue(expected, `${provider}:${state}`)) return back("error=state");

  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.nextUrl.origin));
  const viewer = await viewerFor(user.id);
  if (!viewer) return back("error=no-clinic");

  const result = await completeConnection({
    provider,
    code,
    redirectUri: new URL(`/api/integrations/${raw.toLowerCase()}/callback`, request.nextUrl.origin).toString(),
    workspaceId: viewer.workspaceId,
    profileId: user.id,
  });
  return back(result.ok ? `connected=${raw.toLowerCase()}` : "error=exchange");
}
