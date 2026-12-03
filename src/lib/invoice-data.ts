import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  rupeesOf,
  statusFor,
  totalsOf,
  validateInvoice,
  paiseOf,
  type BillingSummary,
  type InvoiceInput,
  type InvoiceListRow,
  type InvoiceStatusKey,
  type InvoicesResponse,
  type PatientOption,
  type PaymentMethodKey,
} from "@/lib/invoice-form";

const LIST_LIMIT = 200;
const PATIENT_LIMIT = 500;

/** Invoices for one location or one patient, newest first, plus the location's totals. */
export async function listInvoices(workspaceId: number, filter: { outletId?: string; patientId?: string }): Promise<InvoicesResponse> {
  const where: Prisma.InvoiceWhereInput = {
    workspaceId,
    ...(filter.outletId ? { outletId: filter.outletId } : {}),
    ...(filter.patientId ? { patientId: filter.patientId } : {}),
  };

  const [rows, totals] = await Promise.all([
    db.invoice.findMany({
      where,
      orderBy: [{ issuedAt: "desc" }, { number: "desc" }],
      take: LIST_LIMIT,
      select: {
        id: true,
        number: true,
        status: true,
        issuedAt: true,
        total: true,
        amountPaid: true,
        patientId: true,
        patient: { select: { fullName: true, mrn: true } },
        outlet: { select: { name: true, branch: true } },
        payments: { orderBy: { paidAt: "desc" }, take: 1, select: { method: true } },
        _count: { select: { items: true } },
      },
    }),
    filter.outletId
      ? db.invoice.aggregate({
          where: { workspaceId, outletId: filter.outletId, status: { not: "VOID" } },
          _count: { _all: true },
          _sum: { total: true, amountPaid: true },
        })
      : null,
  ]);

  const invoices: InvoiceListRow[] = rows.map((r) => ({
    id: r.id,
    number: r.number,
    status: r.status as InvoiceStatusKey,
    issuedAt: r.issuedAt.toISOString(),
    patientId: r.patientId,
    patientName: r.patient.fullName,
    patientMrn: r.patient.mrn,
    outletName: r.outlet.name,
    outletBranch: r.outlet.branch,
    total: r.total.toNumber(),
    paid: r.amountPaid.toNumber(),
    method: (r.payments[0]?.method as PaymentMethodKey | undefined) ?? null,
    itemCount: r._count.items,
  }));

  let summary: BillingSummary | null = null;
  if (totals) {
    const billed = totals._sum.total?.toNumber() ?? 0;
    const collected = totals._sum.amountPaid?.toNumber() ?? 0;
    summary = { invoices: totals._count._all, billed, collected, outstanding: billed - collected };
  }
  return { invoices, summary };
}

/** Patients of this clinic for the invoice dropdown. Matches name, MRN or phone when a search is given. */
export async function listPatientOptions(workspaceId: number, q: string): Promise<PatientOption[]> {
  const term = q.trim();
  const rows = await db.patient.findMany({
    where: {
      workspaceId,
      ...(term
        ? {
            OR: [
              { fullName: { contains: term, mode: "insensitive" } },
              { mrn: { contains: term, mode: "insensitive" } },
              { phone: { contains: term } },
            ],
          }
        : {}),
    },
    orderBy: { fullName: "asc" },
    take: PATIENT_LIMIT,
    select: { id: true, fullName: true, mrn: true },
  });
  return rows.map((r) => ({ id: r.id, name: r.fullName, mrn: r.mrn }));
}

type CreateResult =
  | { ok: true; id: string; number: string; status: InvoiceStatusKey; total: number; patientName: string }
  | { ok: false; status: 400 | 500; error: string; fieldErrors?: Record<string, string> };

/**
 * Saves an invoice with its items and any payment received now, in one transaction. The number is the next
 * INV-number for the clinic. The patient's record shows the invoice straight away, because it is read from here.
 */
export async function createInvoice(workspaceId: number, profileId: string, input: InvoiceInput): Promise<CreateResult> {
  const fieldErrors = validateInvoice(input);
  if (Object.keys(fieldErrors).length > 0) return { ok: false, status: 400, error: "Some details need fixing.", fieldErrors };

  const [outlet, patient, workspace] = await Promise.all([
    db.outlet.findFirst({ where: { id: input.outletId, workspaceId, archivedAt: null }, select: { id: true } }),
    db.patient.findFirst({ where: { id: input.patientId, workspaceId }, select: { id: true, fullName: true } }),
    db.workspace.findUnique({ where: { id: workspaceId }, select: { currency: true } }),
  ]);
  if (!outlet) return { ok: false, status: 400, error: "Choose a location.", fieldErrors: { outletId: "That location is not part of this clinic." } };
  if (!patient) return { ok: false, status: 400, error: "Choose a patient.", fieldErrors: { patientId: "That patient is not part of this clinic." } };

  const { subtotalPaise, taxPaise, totalPaise } = totalsOf(input.items, input.tax);
  const paidPaise = paiseOf(input.paidNow);
  const status = statusFor(totalPaise, paidPaise);
  const money = (paise: number) => rupeesOf(paise).toFixed(2);
  const reference = input.reference.trim() || null;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const created = await db.$transaction(async (tx) => {
        const last = await tx.$queryRaw<{ max: number | null }[]>`
          SELECT MAX(CAST(SUBSTRING("number" FROM 5) AS INTEGER)) AS max
          FROM invoices
          WHERE "workspaceId" = ${workspaceId} AND "number" ~ '^INV-[0-9]+$'`;
        const number = `INV-${(last[0]?.max ?? 1000) + 1}`;

        return tx.invoice.create({
          data: {
            workspaceId,
            outletId: input.outletId,
            patientId: input.patientId,
            number,
            status,
            currency: workspace?.currency ?? "INR",
            subtotal: money(subtotalPaise),
            tax: money(taxPaise),
            total: money(totalPaise),
            amountPaid: money(paidPaise),
            createdById: profileId,
            items: {
              create: input.items.map((item) => ({
                workspaceId,
                label: item.label.trim(),
                quantity: item.quantity,
                unitPrice: money(paiseOf(item.unitPrice)),
                amount: money(paiseOf(item.unitPrice) * item.quantity),
              })),
            },
            ...(paidPaise > 0
              ? {
                  payments: {
                    create: {
                      workspaceId,
                      amount: money(paidPaise),
                      method: input.method ?? "OTHER",
                      reference,
                      recordedById: profileId,
                    },
                  },
                }
              : {}),
          },
          select: { id: true, number: true, status: true, total: true },
        });
      });
      return {
        ok: true,
        id: created.id,
        number: created.number,
        status: created.status as InvoiceStatusKey,
        total: created.total.toNumber(),
        patientName: patient.fullName,
      };
    } catch (err) {
      // Two saves at the same moment can pick the same number. The database refuses one; try again with the next.
      const duplicate = err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
      if (!duplicate || attempt === 2) return { ok: false, status: 500, error: "The invoice could not be saved. Nothing was created. Try again." };
    }
  }
  return { ok: false, status: 500, error: "The invoice could not be saved. Nothing was created. Try again." };
}
