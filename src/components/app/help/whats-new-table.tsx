"use client";

import { useMemo, useState } from "react";
import { Badge, Card, CardHeader } from "../ui";
import { Pagination, usePagination } from "../pagination";
import { formatUpdateDate } from "./updates-list";
import { PRODUCT_UPDATE_KIND_LABEL, type ProductUpdate, type ProductUpdateKind } from "@/lib/updates";
import { useApi } from "@/lib/use-api";

const field =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";

const KIND_OPTIONS = (Object.keys(PRODUCT_UPDATE_KIND_LABEL) as ProductUpdateKind[]).map((k) => ({ value: k, label: PRODUCT_UPDATE_KIND_LABEL[k].label }));

/** What's new as a table. Loads the entries from /api/updates and filters them in the browser. */
export default function WhatsNewTable() {
  const updates = useApi<{ updates: ProductUpdate[] }>("/api/updates", 60_000);
  const [kind, setKind] = useState<ProductUpdateKind | "ALL">("ALL");
  const [query, setQuery] = useState("");

  const list = useMemo(() => updates.data?.updates ?? [], [updates.data]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return list.filter((u) => (kind === "ALL" || u.kind === kind) && (!q || u.title.toLowerCase().includes(q) || u.body.toLowerCase().includes(q)));
  }, [list, kind, query]);
  const paged = usePagination(shown, 8);

  return (
    <Card>
      <CardHeader title="Latest changes" />

      <div className="grid grid-cols-1 gap-gutter-sm border-b border-outline-variant p-gutter-md sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <label className="flex flex-col gap-1 font-label text-label-md text-on-surface-variant">
          Search
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search what changed" className={field} />
        </label>
        <label className="flex flex-col gap-1 font-label text-label-md text-on-surface-variant">
          Type
          <select value={kind} onChange={(e) => setKind(e.target.value as ProductUpdateKind | "ALL")} className={field}>
            <option value="ALL">All types</option>
            {KIND_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {updates.error ? (
        <div className="flex flex-col items-start gap-gutter-sm p-gutter-xl">
          <p className="font-body text-body-md text-on-surface-variant">{updates.error}</p>
          <button type="button" onClick={() => void updates.reload()} className="font-label text-label-lg text-primary hover:underline">
            Try again
          </button>
        </div>
      ) : updates.loading ? (
        <p className="p-gutter-xl text-center font-body text-body-md text-on-surface-variant">Loading what&apos;s new…</p>
      ) : list.length === 0 ? (
        <p className="p-gutter-xl text-center font-body text-body-md text-on-surface-variant">Nothing new yet.</p>
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-center gap-gutter-sm p-gutter-xl text-center">
          <p className="font-body text-body-md text-on-surface-variant">No changes match these filters.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setKind("ALL");
            }}
            className="font-label text-label-lg text-primary hover:underline"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left">
            <caption className="sr-only">What has changed in Swwasth OS</caption>
            <thead className="bg-background font-label text-label-md text-on-surface-variant">
              <tr>
                <th scope="col" className="whitespace-nowrap px-gutter-lg py-gutter-sm font-semibold">Date</th>
                <th scope="col" className="py-gutter-sm font-semibold">Type</th>
                <th scope="col" className="py-gutter-sm pr-gutter-lg font-semibold">Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant font-body text-body-md text-on-surface">
              {paged.pageItems.map((u) => {
                const k = PRODUCT_UPDATE_KIND_LABEL[u.kind];
                return (
                  <tr key={u.id} className="align-top hover:bg-surface-container-low">
                    <td className="whitespace-nowrap px-gutter-lg py-gutter-md text-on-surface-variant">{formatUpdateDate(u.publishedOn)}</td>
                    <td className="py-gutter-md">
                      <Badge tone={k.tone}>{k.label}</Badge>
                    </td>
                    <td className="py-gutter-md pr-gutter-lg">
                      <p className="font-label text-label-lg text-on-surface">{u.title}</p>
                      <p className="text-on-surface-variant">{u.body}</p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination p={paged} noun="updates" />
    </Card>
  );
}
