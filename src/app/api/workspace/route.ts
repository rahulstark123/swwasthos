import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { getWorkspaceForUser } from "@/lib/workspace-data";

// Personal and clinic data: never cached by browsers or proxies.
const NO_STORE = { "Cache-Control": "no-store" };

/** The signed-in person's clinic: profile, workspace, branches and menu. Used right after sign-in. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401, headers: NO_STORE });

  const data = await getWorkspaceForUser(user.id);
  if (!data) return NextResponse.json({ error: "No clinic is linked to this account." }, { status: 404, headers: NO_STORE });

  return NextResponse.json(data, { headers: NO_STORE });
}
