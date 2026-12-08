import "server-only";
import { db } from "@/lib/db";
import type { ProductUpdate, ProductUpdateKind } from "@/lib/updates";

const LIMIT = 200;

/** What's new entries, newest first. The same list for every clinic. */
export async function listProductUpdates(): Promise<ProductUpdate[]> {
  const rows = await db.productUpdate.findMany({
    orderBy: [{ publishedOn: "desc" }, { createdAt: "desc" }],
    take: LIMIT,
    select: { id: true, kind: true, title: true, body: true, publishedOn: true },
  });
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind as ProductUpdateKind,
    title: r.title,
    body: r.body,
    publishedOn: r.publishedOn.toISOString().slice(0, 10),
  }));
}
