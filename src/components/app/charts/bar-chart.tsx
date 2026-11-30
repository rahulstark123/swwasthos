"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

// Colours come from the validated categorical pair (blue #2a78d6, orange #eb6834).
export type BarSeries = { name: string; color: string; values: number[] };

type Props = {
  labels: string[];
  series: BarSeries[]; // one series, or two stacked (first at the bottom)
  ariaLabel: string;
  format?: (v: number) => string;
  height?: number;
};

const GAP = 2; // surface gap between stacked segments
const R = 4; // rounded data end

function niceMax(v: number) {
  if (v <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * pow;
}

/** Rect with only the top corners rounded, anchored to the baseline. */
function topRounded(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`;
}

export default function BarChart({ labels, series, ariaLabel, format = (v) => String(v), height = 220 }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(600);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setW(Math.max(260, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const H = height;
  const m = { l: 44, r: 8, t: 10, b: 26 };
  const n = labels.length;
  const totals = labels.map((_, i) => series.reduce((s, ser) => s + ser.values[i], 0));
  const max = niceMax(Math.max(...totals, 1));
  const innerW = W - m.l - m.r;
  const innerH = H - m.t - m.b;
  const band = innerW / n;
  const barW = Math.max(3, Math.min(34, band * 0.68));
  const bx = (i: number) => m.l + i * band + (band - barW) / 2;
  const y = (v: number) => m.t + innerH - (v / max) * innerH;
  const ticks = [0, max / 2, max];
  const labelEvery = Math.max(1, Math.ceil(n / 7));

  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === "ArrowRight") setActive((a) => Math.min(n - 1, (a ?? -1) + 1));
    if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? n) - 1));
    if (e.key === "Escape") setActive(null);
  };

  const tipLeft = active === null ? 0 : ((bx(active) + barW / 2) / W) * 100;
  const tipShift = active !== null && active < 2 ? "0%" : active !== null && active > n - 3 ? "-100%" : "-50%";

  return (
    <div className="flex flex-col gap-gutter-sm">
      {series.length > 1 && (
        <ul className="flex flex-wrap items-center gap-gutter-md font-label text-label-md text-on-surface-variant" aria-label="Legend">
          {series.map((s) => (
            <li key={s.name} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: s.color }} aria-hidden="true" />
              {s.name}
            </li>
          ))}
        </ul>
      )}
      <div ref={wrapRef} className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width={W}
          height={H}
          role="img"
          aria-label={ariaLabel}
          tabIndex={0}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
          onPointerLeave={() => setActive(null)}
          className="block max-w-full touch-none select-none outline-none focus-visible:ring-[3px] focus-visible:ring-emerald/30"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} className={t === 0 ? "stroke-outline" : "stroke-outline-variant"} strokeWidth={1} strokeDasharray={t === 0 ? undefined : "2 3"} />
              <text x={m.l - 6} y={y(t)} dy="0.35em" textAnchor="end" className="fill-on-surface-variant" fontSize={10}>
                {format(t)}
              </text>
            </g>
          ))}

          {labels.map((label, i) => {
            let base = 0;
            const segs = series.map((s, si) => {
              const v = s.values[i];
              const y0 = y(base);
              const y1 = y(base + v);
              base += v;
              const isTop = series.slice(si + 1).every((later) => later.values[i] === 0);
              const h = Math.max(0, y0 - y1 - (si > 0 && v > 0 ? GAP : 0));
              if (v <= 0 || h <= 0) return null;
              const top = y1;
              return isTop ? (
                <path key={s.name} d={topRounded(bx(i), top, barW, h, R)} fill={s.color} />
              ) : (
                <rect key={s.name} x={bx(i)} y={top} width={barW} height={h} fill={s.color} />
              );
            });
            return (
              <g key={label + i} opacity={active === null || active === i ? 1 : 0.55}>
                {segs}
                {/* hit target larger than the mark */}
                <rect x={m.l + i * band} y={m.t} width={band} height={innerH} fill="transparent" onPointerEnter={() => setActive(i)} />
              </g>
            );
          })}

          {labels.map((label, i) =>
            i % labelEvery === 0 || i === n - 1 ? (
              <text key={`x-${i}`} x={bx(i) + barW / 2} y={H - 8} textAnchor="middle" className="fill-on-surface-variant" fontSize={10}>
                {label}
              </text>
            ) : null,
          )}
        </svg>

        {active !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 min-w-[140px] rounded-sm border border-outline-variant bg-surface px-3 py-2 shadow-lg"
            style={{ left: `${tipLeft}%`, transform: `translateX(${tipShift})` }}
          >
            <p className="font-label text-label-md text-on-surface">{labels[active]}</p>
            {series.map((s) => (
              <p key={s.name} className="flex items-center gap-1.5 whitespace-nowrap font-body text-body-sm text-on-surface-variant">
                <span className="h-2 w-2 rounded-[2px]" style={{ background: s.color }} aria-hidden="true" />
                {s.name}: <span className="font-label tabular-nums text-on-surface">{format(s.values[active])}</span>
              </p>
            ))}
            {series.length > 1 && (
              <p className="mt-0.5 border-t border-outline-variant pt-0.5 font-body text-body-sm text-on-surface-variant">
                Total: <span className="font-label tabular-nums text-on-surface">{format(totals[active])}</span>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
