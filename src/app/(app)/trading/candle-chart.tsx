"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/date";
import { formatNumber } from "@/lib/format";
import { bollinger, macd, rsi, sma, type Bar } from "@/lib/trading/indicators";

const W = 1000;
const RANGES = [
  { key: "3m", label: "3B", days: 66 },
  { key: "6m", label: "6B", days: 132 },
  { key: "1y", label: "1T", days: 252 },
  { key: "all", label: "Semua", days: Infinity },
] as const;

function path(values: (number | null)[], x: (i: number) => number, y: (v: number) => number): string {
  let d = "";
  let pen = false;
  values.forEach((v, i) => {
    if (v == null) {
      pen = false;
      return;
    }
    d += `${pen ? "L" : "M"}${x(i).toFixed(2)},${y(v).toFixed(2)}`;
    pen = true;
  });
  return d;
}

/** Grafik candlestick SVG ringan dengan SMA, Bollinger, volume, RSI, dan MACD. */
export function CandleChart({ bars, decimals = 0 }: { bars: Bar[]; decimals?: number }) {
  const [range, setRange] = React.useState<(typeof RANGES)[number]["key"]>("6m");
  const [hover, setHover] = React.useState<number | null>(null);
  const [show, setShow] = React.useState({ sma: true, bb: false });

  // Indikator dihitung dari seluruh data agar nilai awal rentang tidak kosong.
  const all = React.useMemo(() => {
    const c = bars.map((b) => b.close);
    return { s20: sma(c, 20), s50: sma(c, 50), bb: bollinger(c), rsi: rsi(c), macd: macd(c) };
  }, [bars]);

  const days = RANGES.find((r) => r.key === range)!.days;
  const start = Math.max(0, bars.length - (Number.isFinite(days) ? days : bars.length));
  const view = bars.slice(start);
  const sl = <T,>(s: T[]) => s.slice(start);
  const n = view.length;
  if (!n) return null;

  const H = 300;
  const lows = view.map((b) => b.low);
  const highs = view.map((b) => b.high);
  if (show.bb) {
    sl(all.bb.lower).forEach((v) => v != null && lows.push(v));
    sl(all.bb.upper).forEach((v) => v != null && highs.push(v));
  }
  const lo = Math.min(...lows);
  const hi = Math.max(...highs);
  const pad = (hi - lo) * 0.05 || 1;
  const yMin = lo - pad;
  const yMax = hi + pad;
  const step = W / n;
  const x = (i: number) => i * step + step / 2;
  const y = (v: number) => H - ((v - yMin) / (yMax - yMin)) * H;
  const bodyW = Math.max(1, step * 0.65);
  const vols = view.map((b) => b.volume ?? 0);
  const vMax = Math.max(...vols, 1);

  const rs = sl(all.rsi);
  const m = { line: sl(all.macd.line), signal: sl(all.macd.signal), hist: sl(all.macd.hist) };
  const mAbs = Math.max(...m.hist.map((v) => Math.abs(v ?? 0)), ...m.line.map((v) => Math.abs(v ?? 0)), 1e-9);

  const hb = hover != null ? view[hover] : view[n - 1];
  const hi20 = hover != null ? sl(all.s20)[hover] : sl(all.s20)[n - 1];
  const hr = hover != null ? rs[hover] : rs[n - 1];
  const fmt = (v: number | null | undefined) => (v == null ? "-" : formatNumber(v, decimals));

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - rect.left) / rect.width) * n);
    setHover(i >= 0 && i < n ? i : null);
  };

  const ticks = [yMax - pad, (yMax + yMin) / 2, yMin + pad];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
          <span className="font-medium text-foreground">{formatDate(hb.date, { day: "numeric", month: "short", year: "numeric" })}</span>
          <span>O {fmt(hb.open)}</span>
          <span>H {fmt(hb.high)}</span>
          <span>L {fmt(hb.low)}</span>
          <span>C {fmt(hb.close)}</span>
          {hb.volume != null && <span>Vol {formatNumber(hb.volume)}</span>}
          <span className="text-chart-3">SMA20 {fmt(hi20)}</span>
          <span>RSI {hr != null ? formatNumber(hr, 1) : "-"}</span>
        </div>
        <div className="flex items-center gap-1">
          {(["sma", "bb"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setShow((s) => ({ ...s, [k]: !s[k] }))}
              className={cn("rounded-md border px-2 py-0.5", show[k] ? "bg-accent text-accent-foreground" : "text-muted-foreground")}
            >
              {k === "sma" ? "SMA 20/50" : "Bollinger"}
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-border" />
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRange(r.key)}
              className={cn("rounded-md px-2 py-0.5", range === r.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent")}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-64 w-full sm:h-72" role="img" aria-label="Grafik candlestick harian">
          {ticks.map((t) => (
            <line key={t} x1={0} x2={W} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
          ))}
          {show.bb && (
            <>
              <path d={path(sl(all.bb.upper), x, y)} fill="none" stroke="var(--chart-5)" strokeOpacity={0.6} vectorEffect="non-scaling-stroke" />
              <path d={path(sl(all.bb.lower), x, y)} fill="none" stroke="var(--chart-5)" strokeOpacity={0.6} vectorEffect="non-scaling-stroke" />
            </>
          )}
          {view.map((b, i) => {
            const up = b.close >= b.open;
            const color = up ? "var(--success)" : "var(--destructive)";
            const top = y(Math.max(b.open, b.close));
            const h = Math.max(0.8, Math.abs(y(b.open) - y(b.close)));
            return (
              <g key={b.date}>
                <line x1={x(i)} x2={x(i)} y1={y(b.high)} y2={y(b.low)} stroke={color} vectorEffect="non-scaling-stroke" />
                <rect x={x(i) - bodyW / 2} y={top} width={bodyW} height={h} fill={color} />
              </g>
            );
          })}
          {show.sma && (
            <>
              <path d={path(sl(all.s20), x, y)} fill="none" stroke="var(--chart-3)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
              <path d={path(sl(all.s50), x, y)} fill="none" stroke="var(--chart-1)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
            </>
          )}
          {hover != null && <line x1={x(hover)} x2={x(hover)} y1={0} y2={H} stroke="var(--muted-foreground)" strokeOpacity={0.5} vectorEffect="non-scaling-stroke" />}
        </svg>
        <div className="pointer-events-none absolute inset-y-0 right-1 flex flex-col justify-between py-3 text-[10px] text-muted-foreground tabular-nums">
          {ticks.map((t) => (
            <span key={t} className="rounded bg-background/70 px-1">
              {fmt(t)}
            </span>
          ))}
        </div>
      </div>

      <svg viewBox={`0 0 ${W} 50`} preserveAspectRatio="none" className="h-10 w-full" aria-label="Volume">
        {view.map((b, i) => (
          <rect
            key={b.date}
            x={x(i) - bodyW / 2}
            y={50 - ((b.volume ?? 0) / vMax) * 50}
            width={bodyW}
            height={((b.volume ?? 0) / vMax) * 50}
            fill={b.close >= b.open ? "var(--success)" : "var(--destructive)"}
            opacity={0.35}
          />
        ))}
      </svg>

      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <p className="text-[11px] text-muted-foreground">RSI 14 (garis 30 dan 70)</p>
          <svg viewBox={`0 0 ${W} 80`} preserveAspectRatio="none" className="h-16 w-full" aria-label="RSI">
            <rect x={0} y={80 - 0.7 * 80} width={W} height={0.4 * 80} fill="var(--accent)" opacity={0.5} />
            <path d={path(rs, x, (v) => 80 - (v / 100) * 80)} fill="none" stroke="var(--chart-4)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">MACD 12/26/9</p>
          <svg viewBox={`0 0 ${W} 80`} preserveAspectRatio="none" className="h-16 w-full" aria-label="MACD">
            {m.hist.map((v, i) =>
              v == null ? null : (
                <rect
                  key={i}
                  x={x(i) - bodyW / 2}
                  y={v >= 0 ? 40 - (v / mAbs) * 38 : 40}
                  width={bodyW}
                  height={Math.abs(v / mAbs) * 38}
                  fill={v >= 0 ? "var(--success)" : "var(--destructive)"}
                  opacity={0.5}
                />
              ),
            )}
            <path d={path(m.line, x, (v) => 40 - (v / mAbs) * 38)} fill="none" stroke="var(--chart-1)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
            <path d={path(m.signal, x, (v) => 40 - (v / mAbs) * 38)} fill="none" stroke="var(--chart-3)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
      </div>
    </div>
  );
}
