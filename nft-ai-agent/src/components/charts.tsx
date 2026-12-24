// Lightweight SVG charts — no external chart dependency.
// Every chart accepts explicit `source` / `updatedAt` labels so callers can
// always disclose data provenance.

import React, { useId, useMemo, useState } from 'react';
import { cx } from './ui';
import { formatCompact, formatNumber } from '../lib/format';

export interface SeriesPoint {
  t: number;
  v: number;
}

function niceTicks(min: number, max: number, count = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1;
    min -= pad;
    max += pad;
  }
  const span = max - min;
  const step0 = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const norm = step0 / mag;
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
  const start = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 0.5; v += step) ticks.push(Number(v.toFixed(10)));
  return ticks;
}

const W = 640;
const H = 240;
const PAD = { l: 52, r: 14, t: 16, b: 30 };

export interface ChartProps {
  points: SeriesPoint[];
  color?: string;
  fillFrom?: string;
  label: string;
  format?: (v: number) => string;
  source: string;
  updatedAt: string;
  unit?: string;
  className?: string;
}

export function AreaChart({
  points,
  color = '#38bdf8',
  fillFrom = 'rgba(56,189,248,0.28)',
  label,
  format = (v) => formatNumber(v, 2),
  source,
  updatedAt,
  unit,
  className,
}: ChartProps) {
  const gid = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);

  const { path, area, xs, ys, minV, maxV } = useMemo(() => {
    if (points.length === 0) return { path: '', area: '', xs: [] as number[], ys: [] as number[], minV: 0, maxV: 0 };
    const vals = points.map((p) => p.v);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const ticks = niceTicks(minV, maxV, 4);
    const lo = Math.min(minV, ticks[0]);
    const hi = Math.max(maxV, ticks[ticks.length - 1]);
    const iw = W - PAD.l - PAD.r;
    const ih = H - PAD.t - PAD.b;
    const xs = points.map((_, i) => PAD.l + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw));
    const ys = points.map((p) => PAD.t + ih - ((p.v - lo) / (hi - lo || 1)) * ih);
    const path = xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ');
    const area = `${path} L${xs[xs.length - 1]},${PAD.t + ih} L${xs[0]},${PAD.t + ih} Z`;
    return { path, area, xs, ys, minV: lo, maxV: hi };
  }, [points]);

  const ticks = niceTicks(minV, maxV, 4);
  const ih = H - PAD.t - PAD.b;
  const hoverPoint = hover !== null ? points[hover] : null;

  if (points.length === 0) {
    return (
      <div className={cx('grid place-items-center rounded-xl border border-dashed border-white/10 py-10 text-[13px] text-white/40', className)}>
        No data available for this window.
      </div>
    );
  }

  return (
    <div className={cx('relative', className)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${label} chart`} onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={`fill-${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={fillFrom} />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </linearGradient>
        </defs>
        {ticks.map((tk) => {
          const y = PAD.t + ih - ((tk - minV) / (maxV - minV || 1)) * ih;
          return (
            <g key={tk}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y} y2={y} stroke="rgba(255,255,255,0.07)" strokeDasharray="3 5" />
              <text x={PAD.l - 8} y={y + 3.5} textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.4)">
                {format(tk)}
              </text>
            </g>
          );
        })}
        <path d={area} fill={`url(#fill-${gid})`} />
        <path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {xs.map((x, i) => (
          <rect
            key={i}
            x={x - (W / Math.max(points.length, 1)) / 2}
            y={PAD.t}
            width={W / Math.max(points.length, 1)}
            height={ih}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
          />
        ))}
        {hover !== null && xs[hover] !== undefined && (
          <g>
            <line x1={xs[hover]} x2={xs[hover]} y1={PAD.t} y2={PAD.t + ih} stroke="rgba(255,255,255,0.25)" />
            <circle cx={xs[hover]} cy={ys[hover]} r="4.5" fill={color} stroke="#04050c" strokeWidth="2" />
          </g>
        )}
        <text x={PAD.l} y={H - 8} fontSize="10" fill="rgba(255,255,255,0.35)">
          {new Date(points[0].t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </text>
        <text x={W - PAD.r} y={H - 8} textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.35)">
          {new Date(points[points.length - 1].t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </text>
      </svg>
      {hoverPoint && (
        <div
          className="pointer-events-none absolute top-2 rounded-lg border border-white/15 bg-black/85 px-2.5 py-1.5 text-[11.5px] text-white shadow-lg"
          style={{
            left: `${Math.min(80, Math.max(4, ((xs[hover as number] ?? 0) / W) * 100 - 8))}%`,
          }}
        >
          <div className="font-semibold">{format(hoverPoint.v)}{unit ? ` ${unit}` : ''}</div>
          <div className="text-white/50">{new Date(hoverPoint.t).toLocaleString()}</div>
        </div>
      )}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 px-1 text-[10.5px] text-white/40">
        <span>
          Source: <span className="text-white/60">{source}</span>
        </span>
        <span>Updated: {new Date(updatedAt).toLocaleString()}</span>
      </div>
    </div>
  );
}

export function BarChart({
  points,
  color = '#a855f7',
  label,
  format = (v) => formatNumber(v, 0),
  source,
  updatedAt,
  className,
}: Omit<ChartProps, 'fillFrom' | 'unit'>) {
  const [hover, setHover] = useState<number | null>(null);
  const maxV = points.length ? Math.max(...points.map((p) => p.v)) : 1;
  const ih = H - PAD.t - PAD.b;
  const iw = W - PAD.l - PAD.r;
  const bw = points.length ? (iw / points.length) * 0.62 : 0;

  if (points.length === 0) {
    return (
      <div className={cx('grid place-items-center rounded-xl border border-dashed border-white/10 py-10 text-[13px] text-white/40', className)}>
        No data available for this window.
      </div>
    );
  }

  return (
    <div className={cx('relative', className)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${label} chart`} onMouseLeave={() => setHover(null)}>
        {niceTicks(0, maxV, 4).map((tk) => {
          const y = PAD.t + ih - (tk / (maxV || 1)) * ih;
          return (
            <g key={tk}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y} y2={y} stroke="rgba(255,255,255,0.07)" strokeDasharray="3 5" />
              <text x={PAD.l - 8} y={y + 3.5} textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.4)">
                {format(tk)}
              </text>
            </g>
          );
        })}
        {points.map((p, i) => {
          const cx0 = PAD.l + (i + 0.5) * (iw / points.length);
          const h = (p.v / (maxV || 1)) * ih;
          return (
            <g key={i} onMouseEnter={() => setHover(i)}>
              <rect
                x={cx0 - bw / 2}
                y={PAD.t + ih - h}
                width={bw}
                height={Math.max(h, 1)}
                rx="4"
                fill={color}
                opacity={hover === null || hover === i ? 0.9 : 0.45}
              />
              <rect x={cx0 - iw / points.length / 2} y={PAD.t} width={iw / points.length} height={ih} fill="transparent" />
            </g>
          );
        })}
        <text x={PAD.l} y={H - 8} fontSize="10" fill="rgba(255,255,255,0.35)">
          {new Date(points[0].t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </text>
        <text x={W - PAD.r} y={H - 8} textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.35)">
          {new Date(points[points.length - 1].t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </text>
      </svg>
      {hover !== null && points[hover] && (
        <div className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 rounded-lg border border-white/15 bg-black/85 px-2.5 py-1.5 text-center text-[11.5px] text-white shadow-lg">
          <div className="font-semibold">{format(points[hover].v)}</div>
          <div className="text-white/50">{new Date(points[hover].t).toLocaleDateString()}</div>
        </div>
      )}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 px-1 text-[10.5px] text-white/40">
        <span>
          Source: <span className="text-white/60">{source}</span>
        </span>
        <span>Updated: {new Date(updatedAt).toLocaleString()}</span>
      </div>
    </div>
  );
}

export function Sparkline({ points, color = '#22d3ee', className }: { points: number[]; color?: string; className?: string }) {
  if (points.length < 2) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const w = 100;
  const h = 30;
  const d = points
    .map((p, i) => {
      const x = (i / (points.length - 1)) * w;
      const y = h - ((p - min) / (max - min || 1)) * (h - 4) - 2;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cx('h-8 w-24', className)} aria-hidden>
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function DonutChart({
  segments,
  size = 150,
  centerLabel,
  centerValue,
}: {
  segments: { label: string; value: number; color: string }[];
  size?: number;
  centerLabel?: string;
  centerValue?: string;
}) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  const r = 54;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg width={size} height={size} viewBox="0 0 140 140" role="img" aria-label="Distribution chart">
        <circle cx="70" cy="70" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="16" />
        {segments.map((s) => {
          const len = (s.value / total) * c;
          const el = (
            <circle
              key={s.label}
              cx="70"
              cy="70"
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth="16"
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 70 70)"
            />
          );
          offset += len;
          return el;
        })}
        {centerValue && (
          <text x="70" y="66" textAnchor="middle" fontSize="20" fontWeight="700" fill="#fff">
            {centerValue}
          </text>
        )}
        {centerLabel && (
          <text x="70" y="86" textAnchor="middle" fontSize="9.5" fill="rgba(255,255,255,0.5)">
            {centerLabel}
          </text>
        )}
      </svg>
      <ul className="space-y-2 text-[12.5px]">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-2 text-white/70">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
            <span className="flex-1">{s.label}</span>
            <span className="font-semibold text-white">{formatCompact(s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
