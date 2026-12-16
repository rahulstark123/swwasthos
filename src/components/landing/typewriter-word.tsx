"use client";

import { useEffect, useState } from "react";

const TYPE_MS = 90;
const DELETE_MS = 45;
const HOLD_MS = 1800;
const NEXT_MS = 350;

/**
 * Types each word letter by letter, holds it, deletes it, then moves to the next word.
 * Visitors who prefer reduced motion see the first word in full, with no animation.
 */
export function TypewriterWord({
  words,
  onWordChange,
}: {
  words: string[];
  /** Called with the index of the next word, just before it is typed. */
  onWordChange?: (index: number) => void;
}) {
  const [wordIndex, setWordIndex] = useState(0);
  const [count, setCount] = useState(words[0]?.length ?? 0);
  const [deleting, setDeleting] = useState(false);
  const current = words[wordIndex] ?? "";

  useEffect(() => {
    if (words.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let timeout: number;
    if (!deleting && count < current.length) {
      timeout = window.setTimeout(() => setCount(count + 1), TYPE_MS);
    } else if (!deleting) {
      timeout = window.setTimeout(() => setDeleting(true), HOLD_MS);
    } else if (count > 0) {
      timeout = window.setTimeout(() => setCount(count - 1), DELETE_MS);
    } else {
      timeout = window.setTimeout(() => {
        const next = (wordIndex + 1) % words.length;
        setWordIndex(next);
        onWordChange?.(next);
        setDeleting(false);
      }, NEXT_MS);
    }
    return () => window.clearTimeout(timeout);
  }, [count, deleting, current, wordIndex, words.length, onWordChange]);

  return (
    <span className="whitespace-pre">
      {current.slice(0, count)}
      <span className="ml-1 inline-block h-[0.85em] w-[3px] translate-y-[0.08em] animate-pulse rounded-sm bg-muted-foreground motion-reduce:animate-none" />
    </span>
  );
}
