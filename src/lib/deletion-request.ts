import "server-only";
import { db } from "@/lib/db";

/**
 * Deletion requests. A request is a record only: it asks the Rasim Labs team to review the clinic's
 * deletion. Nothing in the app removes the clinic, its staff or its patient records.
 */

export type DeletionRequestView = { id: string; reason: string | null; createdAt: string };

export const REASON_MAX = 500;

export async function openDeletionRequest(workspaceId: number): Promise<DeletionRequestView | null> {
  const open = await db.deletionRequest.findFirst({
    where: { workspaceId, status: "PENDING" },
    orderBy: { createdAt: "desc" },
    select: { id: true, reason: true, createdAt: true },
  });
  return open ? { id: open.id, reason: open.reason, createdAt: open.createdAt.toISOString() } : null;
}

/** Records a new request. Returns null if the clinic already has one open. */
export async function createDeletionRequest(workspaceId: number, profileId: string, reason: string | null): Promise<DeletionRequestView | null> {
  if (await openDeletionRequest(workspaceId)) return null;
  const created = await db.deletionRequest.create({
    data: { workspaceId, requestedById: profileId, reason },
    select: { id: true, reason: true, createdAt: true },
  });
  return { id: created.id, reason: created.reason, createdAt: created.createdAt.toISOString() };
}

/** Withdraws the open request. Returns false if there was none. */
export async function cancelDeletionRequest(workspaceId: number): Promise<boolean> {
  const result = await db.deletionRequest.updateMany({
    where: { workspaceId, status: "PENDING" },
    data: { status: "CANCELLED", cancelledAt: new Date() },
  });
  return result.count > 0;
}
