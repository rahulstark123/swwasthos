"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

// Series colours come from the validated categorical pair (blue #2a78d6, orange #eb6834).
export type TrendSeries = { name: string; color: string; values: number[] };

type Props = {
  labels: string[];
  series: TrendSeries[];
  unit: string;
  ariaLabel: string;
  band?: { low: number; high: number; label: string };
  height?: number;
  format?: (v: number) => string;
};

function fmt(v: number) {
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

export default function TrendChart({ labels, series, unit, ariaLabel, band, height = 150, format }: Props) {
  const show = (v: number) => (format ? format(v) : fmt(v));
  const [active, setActive] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(320);

  // Draw at the real container width so text and markers never scale up on wide cards.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setW(Math.max(220, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = height;
  const multi = series.length > 1;
  const m = { l: 40, r: multi ? 60 : 14, t: 12, b: 24 };
  const n = labels.length;

  const values = series.flatMap((s) => s.values);
  const dataMin = Math.min(...values);
  const dataMax = Math.max(...values);
  let lo = Math.min(dataMin, band?.low ?? dataMin);
  let hi = Math.max(dataMax, band?.high ?? dataMax);
  const pad = (hi - lo) * 0.15 || Math.max(1, hi * 0.05);
  lo -= pad;
  hi += pad;

  const x = (i: number) => (n === 1 ? (m.l + W - m.r) / 2 : m.l + (i * (W - m.l - m.r)) / (n - 1));
  const y = (v: number) => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);
  const ticks = dataMin === dataMax ? [dataMin] : [dataMin, dataMax];

  const pickIndex = (clientX: number, rect: DOMRect) => {
    const vx = ((clientX - rect.left) / rect.width) * W;
    let best = 0;
    for (let i = 1; i < n; i++) if (Math.abs(x(i) - vx) < Math.abs(x(best) - vx)) best = i;
    return best;
  };

  const onMove = (e: PointerEvent<SVGSVGElement>) => setActive(pickIndex(e.clientX, e.currentTarget.getBoundingClientRect()));
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === "ArrowRight") setActive((a) => Math.min(n - 1, (a ?? -1) + 1));
    if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? n) - 1));
    if (e.key === "Escape") setActive(null);
  };

  const tipLeft = active === null ? 0 : (x(active) / W) * 100;
  const tipShift = active === 0 ? "0%" : active === n - 1 ? "-100%" : "-50%";

  return (
    <div className="flex flex-col gap-gutter-sm">
      {(multi || band) && (
        <ul className="flex flex-wrap items-center gap-gutter-md font-label text-label-md text-on-surface-variant" aria-label="Legend">
          {multi && series.map((s) => (
            <li key={s.name} className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: s.color }} aria-hidden="true" />
              {s.name}
            </li>
          ))}
          {band && (
            <li className="flex items-center gap-1.5">
              <span className="h-3 w-4 rounded-sm bg-emerald/15" aria-hidden="true" />
              {band.label}
            </li>
          )}
        </ul>
      )}

      <div ref={wrapRef} className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width={W}
          height={H}
          className="block max-w-full touch-none select-none outline-none focus-visible:ring-[3px] focus-visible:ring-emerald/30"
          role="img"
          aria-label={ariaLabel}
          tabIndex={0}
          onPointerMove={onMove}
          onPointerLeave={() => setActive(null)}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
        >
          {band && (
            <rect x={m.l} width={W - m.l - m.r} y={y(band.high)} height={Math.max(0, y(band.low) - y(band.high))} className="fill-emerald/10" />
          )}

          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} className="stroke-outline-variant" strokeWidth={1} strokeDasharray="2 3" />
              <text x={m.l - 6} y={y(t)} dy="0.35em" textAnchor="end" className="fill-on-surface-variant" fontSize={10}>
                {show(t)}
              </text>
            </g>
          ))}

          {active !== null && <line x1={x(active)} x2={x(active)} y1={m.t} y2={H - m.b} className="stroke-outline" strokeWidth={1} />}

          {series.map((s) => (
            <g key={s.name}>
              {n > 1 && (
                <polyline
                  points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}
              {s.values.map((v, i) => (
                <circle key={i} cx={x(i)} cy={y(v)} r={active === i ? 5 : 4} fill={s.color} stroke="#ffffff" strokeWidth={2} />
              ))}
              {multi && (
                <text x={x(n - 1) + 8} y={y(s.values[n - 1])} dy="0.35em" className="fill-on-surface-variant" fontSize={10} fontWeight={600}>
                  {s.name.split(" ")[0]}
                </text>
              )}
            </g>
          ))}

          <text x={x(0)} y={H - 6} textAnchor={n === 1 ? "middle" : "start"} className="fill-on-surface-variant" fontSize={10}>
            {labels[0]}
          </text>
          {n > 1 && (
            <text x={x(n - 1)} y={H - 6} textAnchor="end" className="fill-on-surface-variant" fontSize={10}>
              {labels[n - 1]}
            </text>
          )}
        </svg>

        {active !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 min-w-[120px] rounded-sm border border-outline-variant bg-surface px-3 py-2 shadow-lg"
            style={{ left: `${tipLeft}%`, transform: `translateX(${tipShift})` }}
            role="status"
          >
            <p className="font-label text-label-md text-on-surface">{labels[active]}</p>
            {series.map((s) => (
              <p key={s.name} className="flex items-center gap-1.5 whitespace-nowrap font-body text-body-sm text-on-surface-variant">
                <span className="h-2 w-2 rounded-full" style={{ background: s.color }} aria-hidden="true" />
                {s.name}: <span className="font-label text-on-surface tabular-nums">{show(s.values[active])}</span> {format ? "" : unit}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
