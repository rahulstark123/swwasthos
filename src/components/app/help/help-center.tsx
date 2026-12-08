"use client";

import { useMemo, useState } from "react";
import { Card, CardHeader, Icon } from "../ui";
import { HELP_AREAS, HELP_TOPICS, type HelpTopic } from "@/lib/help-topics";

const field =
  "w-full rounded-sm border border-outline bg-surface px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-outline focus:border-emerald focus:outline-none focus:ring-[3px] focus:ring-emerald/20";

/** Browse help by area. Pick a topic to see its steps. Used on the Support screen and on the Tutorials page. */
export default function HelpCenter() {
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const topic = HELP_TOPICS.find((t) => t.id === openId) ?? null;

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return HELP_TOPICS;
    return HELP_TOPICS.filter((t) => t.title.toLowerCase().includes(q) || t.summary.toLowerCase().includes(q));
  }, [query]);

  if (topic) return <TopicSteps topic={topic} onBack={() => setOpenId(null)} />;

  return (
    <div className="flex flex-col gap-gutter-lg">
      <label className="flex flex-col gap-1 font-label text-label-lg text-on-surface">
        Search help
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="For example: add patient, invoice, UPI"
          className={field}
        />
      </label>

      {matches.length === 0 ? (
        <p className="p-gutter-xl text-center font-body text-body-md text-on-surface-variant">
          No topics match &ldquo;{query}&rdquo;. Try a shorter word, or contact support.
        </p>
      ) : (
        HELP_AREAS.map((area) => {
          const items = matches.filter((t) => t.area === area);
          if (items.length === 0) return null;
          return (
            <Card key={area}>
              <CardHeader title={area} />
              <ul className="divide-y divide-outline-variant">
                {items.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => setOpenId(t.id)}
                      className="flex w-full items-center gap-gutter-md px-gutter-lg py-gutter-md text-left hover:bg-surface-container-low"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-label text-label-lg text-on-surface">{t.title}</span>
                        <span className="block font-body text-body-sm text-on-surface-variant">{t.summary}</span>
                      </span>
                      <Icon name="chevron_right" className="shrink-0 text-title-md text-on-surface-variant" />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })
      )}
    </div>
  );
}

function TopicSteps({ topic, onBack }: { topic: HelpTopic; onBack: () => void }) {
  return (
    <Card>
      <CardHeader
        title={topic.title}
        action={
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1 font-label text-label-lg text-on-surface-variant hover:text-on-surface">
            <Icon name="arrow_back" className="text-title-md" />
            All help topics
          </button>
        }
      />
      <div className="flex flex-col gap-gutter-md p-gutter-lg">
        <p className="font-body text-body-md text-on-surface-variant">{topic.summary}</p>
        <ol className="flex list-decimal flex-col gap-gutter-sm pl-[1.5rem] font-body text-body-md text-on-surface">
          {topic.steps.map((s) => (
            <li key={s} className="pl-1">
              {s}
            </li>
          ))}
        </ol>
      </div>
    </Card>
  );
}
