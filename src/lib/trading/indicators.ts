/**
 * Indikator teknikal untuk deret harga harian. Semua fungsi mengembalikan array
 * sepanjang input, dengan null untuk periode yang belum cukup data.
 */

export type Bar = { date: string; open: number; high: number; low: number; close: number; volume: number | null };
export type Series = (number | null)[];

export function sma(values: number[], period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

/** EMA dengan nilai awal SMA periode pertama. */
export function ema(values: number[], period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

/** RSI Wilder. */
export function rsi(closes: number[], period = 14): Series {
  const out: Series = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) gain += d;
    else loss -= d;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  const value = () => (avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - 100 / (1 + avgGain / avgLoss));
  out[period] = value();
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(d, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-d, 0)) / period;
    out[i] = value();
  }
  return out;
}

export function macd(closes: number[], fast = 12, slow = 26, signal = 9) {
  const f = ema(closes, fast);
  const s = ema(closes, slow);
  const line: Series = closes.map((_, i) => (f[i] != null && s[i] != null ? (f[i] as number) - (s[i] as number) : null));
  const start = line.findIndex((v) => v != null);
  const sig: Series = new Array(closes.length).fill(null);
  if (start >= 0) {
    const e = ema(line.slice(start) as number[], signal);
    e.forEach((v, i) => (sig[start + i] = v));
  }
  const hist: Series = line.map((v, i) => (v != null && sig[i] != null ? v - (sig[i] as number) : null));
  return { line, signal: sig, hist };
}

export function bollinger(closes: number[], period = 20, mult = 2) {
  const mid = sma(closes, period);
  const upper: Series = new Array(closes.length).fill(null);
  const lower: Series = new Array(closes.length).fill(null);
  for (let i = period - 1; i < closes.length; i++) {
    const m = mid[i] as number;
    let v = 0;
    for (let j = i - period + 1; j <= i; j++) v += (closes[j] - m) ** 2;
    const sd = Math.sqrt(v / period);
    upper[i] = m + mult * sd;
    lower[i] = m - mult * sd;
  }
  return { mid, upper, lower };
}

/** Stochastic %K (dihaluskan) dan %D. */
export function stochastic(bars: Bar[], kPeriod = 14, smoothK = 3, dPeriod = 3) {
  const raw: Series = bars.map((_, i) => {
    if (i < kPeriod - 1) return null;
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - kPeriod + 1; j <= i; j++) {
      hh = Math.max(hh, bars[j].high);
      ll = Math.min(ll, bars[j].low);
    }
    return hh === ll ? 50 : ((bars[i].close - ll) / (hh - ll)) * 100;
  });
  const smooth = (s: Series, p: number): Series =>
    s.map((_, i) => {
      if (i < p - 1) return null;
      const w = s.slice(i - p + 1, i + 1);
      return w.some((x) => x == null) ? null : (w as number[]).reduce((a, b) => a + b, 0) / p;
    });
  const k = smooth(raw, smoothK);
  return { k, d: smooth(k, dPeriod) };
}

/** ADX Wilder beserta +DI dan -DI. */
export function adx(bars: Bar[], period = 14) {
  const n = bars.length;
  const adxOut: Series = new Array(n).fill(null);
  const plusOut: Series = new Array(n).fill(null);
  const minusOut: Series = new Array(n).fill(null);
  if (n <= period * 2) return { adx: adxOut, plusDi: plusOut, minusDi: minusOut };
  let tr = 0;
  let pdm = 0;
  let mdm = 0;
  const dx: number[] = [];
  for (let i = 1; i < n; i++) {
    const up = bars[i].high - bars[i - 1].high;
    const down = bars[i - 1].low - bars[i].low;
    const p = up > down && up > 0 ? up : 0;
    const m = down > up && down > 0 ? down : 0;
    const t = Math.max(bars[i].high - bars[i].low, Math.abs(bars[i].high - bars[i - 1].close), Math.abs(bars[i].low - bars[i - 1].close));
    if (i <= period) {
      tr += t;
      pdm += p;
      mdm += m;
      if (i < period) continue;
    } else {
      tr = tr - tr / period + t;
      pdm = pdm - pdm / period + p;
      mdm = mdm - mdm / period + m;
    }
    const pdi = tr ? (100 * pdm) / tr : 0;
    const mdi = tr ? (100 * mdm) / tr : 0;
    plusOut[i] = pdi;
    minusOut[i] = mdi;
    dx.push(pdi + mdi ? (100 * Math.abs(pdi - mdi)) / (pdi + mdi) : 0);
    if (dx.length === period) adxOut[i] = dx.reduce((a, b) => a + b, 0) / period;
    else if (dx.length > period) adxOut[i] = ((adxOut[i - 1] as number) * (period - 1) + dx[dx.length - 1]) / period;
  }
  return { adx: adxOut, plusDi: plusOut, minusDi: minusOut };
}

export function atr(bars: Bar[], period = 14): Series {
  const out: Series = new Array(bars.length).fill(null);
  let prev: number | null = null;
  for (let i = 1; i < bars.length; i++) {
    const t = Math.max(bars[i].high - bars[i].low, Math.abs(bars[i].high - bars[i - 1].close), Math.abs(bars[i].low - bars[i - 1].close));
    if (i < period) continue;
    if (prev == null) {
      let sum = 0;
      for (let j = i - period + 1; j <= i; j++)
        sum += Math.max(bars[j].high - bars[j].low, Math.abs(bars[j].high - bars[j - 1].close), Math.abs(bars[j].low - bars[j - 1].close));
      prev = sum / period;
    } else prev = (prev * (period - 1) + t) / period;
    out[i] = prev;
  }
  return out;
}

export const last = (s: Series, offset = 0): number | null => s[s.length - 1 - offset] ?? null;
