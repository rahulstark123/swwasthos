import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth/session";
import { viewerFor } from "@/lib/staff-data";
import {
  REPLY_MAX,
  validateTicket,
  type TicketCategory,
  type TicketDetail,
  type TicketInput,
  type TicketMessage,
  type TicketPriority,
  type TicketStatus,
  type TicketSummary,
} from "@/lib/support-data";

const LIST_LIMIT = 100;
/** First ticket number. The first ticket is TK-1001. */
const NUMBER_BASE = 1000;

const SUMMARY_SELECT = {
  id: true,
  number: true,
  subject: true,
  category: true,
  priority: true,
  status: true,
  contactName: true,
  createdAt: true,
  updatedAt: true,
} as const;

const DETAIL_SELECT = {
  ...SUMMARY_SELECT,
  contactPhone: true,
  messages: {
    orderBy: { createdAt: "asc" },
    select: { id: true, fromSupport: true, authorName: true, body: true, createdAt: true },
  },
} as const;

type SummaryRow = {
  id: string;
  number: string;
  subject: string;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  contactName: string;
  createdAt: Date;
  updatedAt: Date;
};

type MessageRow = { id: string; fromSupport: boolean; authorName: string; body: string; createdAt: Date };

const summaryOf = (r: SummaryRow): TicketSummary => ({
  id: r.id,
  number: r.number,
  subject: r.subject,
  category: r.category as TicketCategory,
  priority: r.priority,
  status: r.status,
  contactName: r.contactName,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

const messageOf = (m: MessageRow): TicketMessage => ({
  id: m.id,
  fromSupport: m.fromSupport,
  authorName: m.authorName,
  body: m.body,
  createdAt: m.createdAt.toISOString(),
});

type Failure = { ok: false; status: 400 | 404 | 409 | 500; error: string; fieldErrors?: Record<string, string> };
type Result<T> = { ok: true; value: T } | Failure;

/** The signed-in person's clinic and name, for saving tickets and replies. Null when they cannot be served. */
export async function supportViewer(): Promise<
  { ok: true; workspaceId: number; profileId: string; authorName: string } | { ok: false; status: 401 | 404; error: string }
> {
  const user = await currentUser();
  if (!user) return { ok: false, status: 401, error: "Your session has ended. Sign in again." };
  const viewer = await viewerFor(user.id);
  if (!viewer) return { ok: false, status: 404, error: "No clinic is linked to this account." };
  const profile = await db.profile.findUnique({ where: { id: viewer.profileId }, select: { fullName: true } });
  return {
    ok: true,
    workspaceId: viewer.workspaceId,
    profileId: viewer.profileId,
    authorName: profile?.fullName.trim() || "Clinic team",
  };
}

/** The clinic's tickets, most recently updated first. */
export async function listTickets(workspaceId: number): Promise<TicketSummary[]> {
  const rows = await db.supportTicket.findMany({
    where: { workspaceId },
    orderBy: { updatedAt: "desc" },
    take: LIST_LIMIT,
    select: SUMMARY_SELECT,
  });
  return rows.map(summaryOf);
}

/** One ticket with its replies. Null when it does not exist or belongs to another clinic. */
export async function getTicket(workspaceId: number, id: string): Promise<TicketDetail | null> {
  const row = await db.supportTicket.findFirst({ where: { id, workspaceId }, select: DETAIL_SELECT });
  if (!row) return null;
  return { ...summaryOf(row), contactPhone: row.contactPhone, messages: row.messages.map(messageOf) };
}

/**
 * Saves a new ticket with its first message (the description). The number is the next TK-number. Numbers are unique
 * across all clinics, so the next number is taken from every ticket.
 */
export async function createTicket(workspaceId: number, profileId: string, input: TicketInput): Promise<Result<TicketDetail>> {
  const fieldErrors = validateTicket(input);
  if (Object.keys(fieldErrors).length > 0) return { ok: false, status: 400, error: "Some details need fixing.", fieldErrors };

  const subject = input.subject.trim();
  const contactName = input.contactName.trim();
  const contactPhone = input.contactPhone.trim() || null;
  const description = input.description.trim();

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const created = await db.$transaction(async (tx) => {
        const last = await tx.$queryRaw<{ max: number | null }[]>`
          SELECT MAX(CAST(SUBSTRING("number" FROM 4) AS INTEGER)) AS max
          FROM support_tickets
          WHERE "number" ~ '^TK-[0-9]+$'`;
        const number = `TK-${(last[0]?.max ?? NUMBER_BASE) + 1}`;

        return tx.supportTicket.create({
          data: {
            workspaceId,
            number,
            subject,
            category: input.category,
            priority: input.priority as TicketPriority,
            contactName,
            contactPhone,
            createdById: profileId,
            messages: {
              create: { workspaceId, fromSupport: false, authorName: contactName, authorProfileId: profileId, body: description },
            },
          },
          select: DETAIL_SELECT,
        });
      });
      return {
        ok: true,
        value: { ...summaryOf(created), contactPhone: created.contactPhone, messages: created.messages.map(messageOf) },
      };
    } catch (err) {
      // Two saves at the same moment can pick the same number. The database refuses one; try again with the next.
      const duplicate = err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
      if (!duplicate || attempt === 2) return { ok: false, status: 500, error: "The ticket could not be saved. Try again." };
    }
  }
  return { ok: false, status: 500, error: "The ticket could not be saved. Try again." };
}

/** Adds the clinic's reply to a ticket. The ticket moves to In progress, so support knows it has been answered. */
export async function addReply(
  workspaceId: number,
  ticketId: string,
  profileId: string,
  authorName: string,
  body: string,
): Promise<Result<TicketMessage>> {
  const text = body.trim();
  if (!text) return { ok: false, status: 400, error: "Write a reply first.", fieldErrors: { body: "Write a reply first." } };
  if (text.length > REPLY_MAX) {
    return { ok: false, status: 400, error: "The reply is too long.", fieldErrors: { body: `Keep the reply under ${REPLY_MAX} characters.` } };
  }

  const ticket = await db.supportTicket.findFirst({ where: { id: ticketId, workspaceId }, select: { id: true, status: true } });
  if (!ticket) return { ok: false, status: 404, error: "That ticket was not found." };
  if (ticket.status === "RESOLVED") return { ok: false, status: 409, error: "This ticket is resolved. Reopen it to reply." };

  const [message] = await db.$transaction([
    db.supportMessage.create({
      data: { workspaceId, ticketId, fromSupport: false, authorName, authorProfileId: profileId, body: text },
      select: { id: true, fromSupport: true, authorName: true, body: true, createdAt: true },
    }),
    db.supportTicket.update({ where: { id: ticketId }, data: { status: "IN_PROGRESS" } }),
  ]);
  return { ok: true, value: messageOf(message) };
}

/** The clinic can mark a ticket resolved, or reopen it. Support moves tickets through the other states. */
export async function setClinicStatus(workspaceId: number, ticketId: string, status: "RESOLVED" | "OPEN"): Promise<Result<{ status: TicketStatus }>> {
  const result = await db.supportTicket.updateMany({ where: { id: ticketId, workspaceId }, data: { status } });
  if (result.count === 0) return { ok: false, status: 404, error: "That ticket was not found." };
  return { ok: true, value: { status } };
}
