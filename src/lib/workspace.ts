import "server-only";
import { db } from "@/lib/db";

/**
 * Every clinic workspace has a whole-number workspace ID (1, 2, 3 …). Each clinic table stores it,
 * so queries can filter by it, for example `where: { workspaceId }`. Use this helper to get the
 * workspace of the signed-in team member. Returns null for people with no clinic membership.
 */
export async function workspaceIdForUser(profileId: string): Promise<number | null> {
  const membership = await db.membership.findFirst({
    where: { profileId },
    select: { workspaceId: true },
  });
  return membership?.workspaceId ?? null;
}
