import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import { authorizationUrl, integrationConfigured, parseProvider, STATE_COOKIE } from "@/lib/integrations";

/**
 * GET /api/integrations/[provider]/start: sends the signed-in staff member to Google or Zoho to connect
 * their account. A one-time state value is kept in a short-lived, http-only cookie and checked on return.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const raw = (await params).provider;
  const provider = parseProvider(raw);
  const back = (query: string) => NextResponse.redirect(new URL(`/settings/integrations?${query}`, request.nextUrl.origin));
  if (!provider) return back("error=unknown");
  if (!integrationConfigured(provider)) return back("error=not-set-up");

  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.nextUrl.origin));
  const viewer = await viewerFor(user.id);
  if (!viewer) return back("error=no-clinic");

  const redirectUri = new URL(`/api/integrations/${raw.toLowerCase()}/callback`, request.nextUrl.origin).toString();
  const { url, state } = authorizationUrl(provider, redirectUri);
  const response = NextResponse.redirect(url);
  response.cookies.set(STATE_COOKIE, `${provider}:${state}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/integrations",
    maxAge: 600,
  });
  return response;
}
