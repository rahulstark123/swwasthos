import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Runs before app pages. It refreshes the Supabase session cookie and sends people to sign in
 * when they open a protected page. Real data access is still protected by the server code and
 * database row-level security. This check only decides which page to show.
 */

const CLINIC_PATHS = ["/dashboard", "/queue", "/appointments", "/patients", "/billing", "/reports", "/staff", "/settings", "/support", "/onboarding"];
// /onboarding/patient is listed here too, so it sends people to the patient sign-in tab.
const PATIENT_PATHS = ["/portal", "/onboarding/patient"];

const matches = (pathname: string, prefixes: string[]) => prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getUser checks the session with Supabase, unlike getSession which trusts the cookie alone.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  if (!user && (matches(pathname, CLINIC_PATHS) || matches(pathname, PATIENT_PATHS))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = matches(pathname, PATIENT_PATHS) ? "?as=patient" : "";
    return NextResponse.redirect(url);
  }

  if (user && (pathname === "/login" || pathname === "/signup")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/queue/:path*",
    "/appointments/:path*",
    "/patients/:path*",
    "/billing/:path*",
    "/reports/:path*",
    "/staff/:path*",
    "/settings/:path*",
    "/support/:path*",
    "/portal/:path*",
    "/onboarding/:path*",
    "/login",
    "/signup",
  ],
};
