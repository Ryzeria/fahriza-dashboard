import type { Bar } from "./indicators";

export type Quote = {
  price: number;
  prevClose: number | null;
  change: number | null;
  changePct: number | null;
  currency: string | null;
  time: string | null;
};

export type ChartData = { bars: Bar[]; quote: Quote | null };

export const quoteFrom = (price: number, prev: number | null, currency: string | null, time: string | null): Quote => ({
  price,
  prevClose: prev,
  change: prev != null ? price - prev : null,
  changePct: prev ? (price - prev) / prev : null,
  currency,
  time,
});

const isoDate = (sec: number) => new Date(sec * 1000).toISOString().slice(0, 10);

export type YahooChart = {
  chart?: {
    result?: {
      meta?: { regularMarketPrice?: number; chartPreviousClose?: number; previousClose?: number; currency?: string; regularMarketTime?: number };
      timestamp?: number[];
      indicators?: { quote?: { open?: (number | null)[]; high?: (number | null)[]; low?: (number | null)[]; close?: (number | null)[]; volume?: (number | null)[] }[] };
    }[];
    error?: { description?: string } | null;
  };
};

export function parseYahooChart(data: YahooChart | null): ChartData | null {
  const r = data?.chart?.result?.[0];
  if (!r?.timestamp?.length) return null;
  const q = r.indicators?.quote?.[0] ?? {};
  const bars: Bar[] = [];
  r.timestamp.forEach((t, i) => {
    const c = q.close?.[i];
    if (c == null || !Number.isFinite(c) || c <= 0) return;
    const o = q.open?.[i] ?? c;
    bars.push({
      date: isoDate(t + 7 * 3600), // tanggal bursa WIB
      open: o,
      high: q.high?.[i] ?? Math.max(o, c),
      low: q.low?.[i] ?? Math.min(o, c),
      close: c,
      volume: q.volume?.[i] ?? null,
    });
  });
  const dedup = [...new Map(bars.map((b) => [b.date, b])).values()];
  const m = r.meta ?? {};
  const price = m.regularMarketPrice ?? dedup.at(-1)?.close;
  const prev = dedup.length >= 2 ? dedup.at(-2)!.close : (m.chartPreviousClose ?? null);
  return {
    bars: dedup,
    quote: price ? quoteFrom(price, prev, m.currency ?? null, m.regularMarketTime ? new Date(m.regularMarketTime * 1000).toISOString() : null) : null,
  };
}

