import "server-only";
import { db } from "@/lib/db";
import { LOCKED_ROLES } from "@/lib/permissions";
import { can, type Viewer } from "@/lib/staff-data";
import { COMMUNITY_BODY_MAX, COMMUNITY_TITLE_MAX } from "@/lib/community-limits";

/**
 * The clinic community: patients who have booked, and the posts doctors send them. Patients can read posts only.
 * They cannot post, comment or message anyone. Staff with the Community permission see the posts and how many
 * patients are in the community, and nothing about who they are.
 */

export type CommunityPostRow = {
  id: string;
  title: string | null;
  body: string;
  authorName: string;
  createdAt: string;
  mine: boolean;
  canDelete: boolean;
};

export type StaffCommunity = { memberCount: number; canPost: boolean; posts: CommunityPostRow[] };

export type CommunityResult<T> = { ok: true; value: T } | { ok: false; status: 400 | 403 | 404; error: string; fieldErrors?: Record<string, string> };

/** Adds a patient to the clinic's community. Safe to call again: a patient is only ever added once. */
export async function addToCommunity(workspaceId: number, patientId: string): Promise<void> {
  await db.communityMember.upsert({
    where: { workspaceId_patientId: { workspaceId, patientId } },
    create: { workspaceId, patientId },
    update: {},
  });
}

/** The community as the clinic's staff see it. Null when the viewer does not hold the Community permission. */
export async function staffCommunity(workspaceId: number, viewer: Viewer): Promise<StaffCommunity | null> {
  if (!can(viewer, "community")) return null;
  const isManager = (LOCKED_ROLES as readonly string[]).includes(viewer.role);
  const [memberCount, posts] = await Promise.all([
    db.communityMember.count({ where: { workspaceId } }),
    db.communityPost.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, title: true, body: true, authorName: true, authorId: true, createdAt: true },
    }),
  ]);
  return {
    memberCount,
    canPost: can(viewer, "community"),
    posts: posts.map((p) => {
      const mine = p.authorId === viewer.id;
      return {
        id: p.id,
        title: p.title,
        body: p.body,
        authorName: p.authorName,
        createdAt: p.createdAt.toISOString(),
        mine,
        canDelete: mine || isManager,
      };
    }),
  };
}

function checkPost(input: { title: string; body: string }): { title: string | null; body: string } | { error: Record<string, string> } {
  const title = input.title.trim();
  const body = input.body.trim();
  const fieldErrors: Record<string, string> = {};
  if (title.length > COMMUNITY_TITLE_MAX) fieldErrors.title = `Use ${COMMUNITY_TITLE_MAX} characters or fewer.`;
  if (body.length === 0) fieldErrors.body = "Write the update for your patients.";
  else if (body.length > COMMUNITY_BODY_MAX) fieldErrors.body = `Use ${COMMUNITY_BODY_MAX} characters or fewer.`;
  if (Object.keys(fieldErrors).length > 0) return { error: fieldErrors };
  return { title: title || null, body };
}

/** Posts an update to the community. Needs the Community permission. */
export async function createCommunityPost(workspaceId: number, viewer: Viewer, input: { title: string; body: string }): Promise<CommunityResult<CommunityPostRow>> {
  if (!can(viewer, "community")) return { ok: false, status: 403, error: "You need the Community permission to post." };
  const checked = checkPost(input);
  if ("error" in checked) return { ok: false, status: 400, error: "Some details need fixing.", fieldErrors: checked.error };

  const author = await db.profile.findUnique({ where: { id: viewer.profileId }, select: { fullName: true } });
  const post = await db.communityPost.create({
    data: { workspaceId, authorId: viewer.id, authorName: author?.fullName ?? "Your clinic", title: checked.title, body: checked.body },
    select: { id: true, title: true, body: true, authorName: true, createdAt: true },
  });
  return {
    ok: true,
    value: { id: post.id, title: post.title, body: post.body, authorName: post.authorName, createdAt: post.createdAt.toISOString(), mine: true, canDelete: true },
  };
}

/** Deletes a post. Its author, or an owner or administrator, may delete it. */
export async function deleteCommunityPost(workspaceId: number, viewer: Viewer, id: string): Promise<CommunityResult<true>> {
  if (!can(viewer, "community")) return { ok: false, status: 403, error: "You need the Community permission to change posts." };
  const post = await db.communityPost.findFirst({ where: { id, workspaceId }, select: { id: true, authorId: true } });
  if (!post) return { ok: false, status: 404, error: "That post could not be found." };
  const isManager = (LOCKED_ROLES as readonly string[]).includes(viewer.role);
  if (post.authorId !== viewer.id && !isManager) return { ok: false, status: 403, error: "Only the person who wrote this post, or an owner or administrator, can delete it." };
  await db.communityPost.delete({ where: { id: post.id } });
  return { ok: true, value: true };
}

export type PatientCommunity = {
  clinicName: string;
  member: boolean;
  posts: { id: string; title: string | null; body: string; authorName: string; createdAt: string }[];
};

/** What a patient sees: the clinic's posts, if they are in the community. Nothing about other patients. */
export async function patientCommunity(patientId: string): Promise<PatientCommunity | null> {
  const patient = await db.patient.findUnique({ where: { id: patientId }, select: { workspaceId: true, workspace: { select: { name: true } } } });
  if (!patient) return null;
  const membership = await db.communityMember.findUnique({
    where: { workspaceId_patientId: { workspaceId: patient.workspaceId, patientId } },
    select: { id: true },
  });
  if (!membership) return { clinicName: patient.workspace.name, member: false, posts: [] };

  const posts = await db.communityPost.findMany({
    where: { workspaceId: patient.workspaceId },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, title: true, body: true, authorName: true, createdAt: true },
  });
  return {
    clinicName: patient.workspace.name,
    member: true,
    posts: posts.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })),
  };
}
