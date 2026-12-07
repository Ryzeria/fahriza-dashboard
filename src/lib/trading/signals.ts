import { adx, bollinger, ema, last, macd, rsi, sma, stochastic, type Bar } from "./indicators";

/**
 * Sinyal gabungan dari beberapa indikator. Setiap komponen memberi skor -1 (jual) sampai +1 (beli)
 * dengan bobot dan penjelasan. Ini alat bantu analisis, bukan nasihat keuangan.
 */

export type SignalComponent = { key: string; label: string; score: number; weight: number; detail: string };
export type SignalResult = {
  score: number;
  verdict: "strong_buy" | "buy" | "neutral" | "sell" | "strong_sell";
  components: SignalComponent[];
  asOf: string | null;
  close: number | null;
};

export const VERDICT_LABELS: Record<SignalResult["verdict"], string> = {
  strong_buy: "Beli kuat",
  buy: "Cenderung beli",
  neutral: "Netral",
  sell: "Cenderung jual",
  strong_sell: "Jual kuat",
};

const clamp = (v: number) => Math.max(-1, Math.min(1, v));
const fmt = (v: number, d = 2) => v.toLocaleString("id-ID", { maximumFractionDigits: d });

/** Indeks persilangan terakhir (a memotong b) dalam `lookback` bar terakhir; positif = naik. */
function recentCross(a: (number | null)[], b: (number | null)[], lookback: number): { dir: 1 | -1; ago: number } | null {
  const n = a.length;
  for (let i = n - 1; i >= Math.max(1, n - lookback); i--) {
    const a0 = a[i - 1];
    const b0 = b[i - 1];
    const a1 = a[i];
    const b1 = b[i];
    if (a0 == null || b0 == null || a1 == null || b1 == null) continue;
    if (a0 <= b0 && a1 > b1) return { dir: 1, ago: n - 1 - i };
    if (a0 >= b0 && a1 < b1) return { dir: -1, ago: n - 1 - i };
  }
  return null;
}

export function verdictOf(score: number): SignalResult["verdict"] {
  if (score >= 0.5) return "strong_buy";
  if (score >= 0.15) return "buy";
  if (score > -0.15) return "neutral";
  if (score > -0.5) return "sell";
  return "strong_sell";
}

export function computeSignals(bars: Bar[]): SignalResult {
  const components: SignalComponent[] = [];
  const closes = bars.map((b) => b.close);
  const close = closes.at(-1) ?? null;
  if (bars.length < 30 || close == null) {
    return { score: 0, verdict: "neutral", components, asOf: bars.at(-1)?.date ?? null, close };
  }

  // 1. Tren harga terhadap SMA 50 dan SMA 200, ditambah golden/death cross SMA 20/50.
  const s20 = sma(closes, 20);
  const s50 = sma(closes, 50);
  const s200 = sma(closes, 200);
  const m50 = last(s50);
  const m200 = last(s200);
  if (m50 != null) {
    let score = close > m50 ? 0.5 : -0.5;
    let detail = `Harga ${close > m50 ? "di atas" : "di bawah"} SMA50 (${fmt(m50)})`;
    if (m200 != null) {
      score += close > m200 ? 0.3 : -0.3;
      detail += `, ${close > m200 ? "di atas" : "di bawah"} SMA200 (${fmt(m200)})`;
    }
    const cross = recentCross(s20, s50, 10);
    if (cross) {
      score += cross.dir * 0.4;
      detail += `; ${cross.dir > 0 ? "golden cross" : "death cross"} SMA20/50 ${cross.ago} hari lalu`;
    }
    components.push({ key: "trend", label: "Tren SMA", score: clamp(score), weight: 1.5, detail });
  }

  // 2. Persilangan EMA 12/26.
  const e12 = ema(closes, 12);
  const e26 = ema(closes, 26);
  const le12 = last(e12);
  const le26 = last(e26);
  if (le12 != null && le26 != null) {
    const cross = recentCross(e12, e26, 5);
    const score = cross ? cross.dir : le12 > le26 ? 0.5 : -0.5;
    components.push({
      key: "ema",
      label: "EMA 12/26",
      score,
      weight: 1,
      detail: cross
        ? `EMA12 memotong ${cross.dir > 0 ? "ke atas" : "ke bawah"} EMA26 ${cross.ago} hari lalu`
        : `EMA12 ${le12 > le26 ? "di atas" : "di bawah"} EMA26`,
    });
  }

  // 3. RSI 14: jenuh jual memberi peluang naik, jenuh beli memberi risiko turun.
  const r = last(rsi(closes, 14));
  if (r != null) {
    const score = r <= 30 ? 1 : r >= 70 ? -1 : clamp((50 - r) / 40);
    const zone = r <= 30 ? "jenuh jual" : r >= 70 ? "jenuh beli" : "netral";
    components.push({ key: "rsi", label: "RSI 14", score, weight: 1, detail: `RSI ${fmt(r, 1)} (${zone})` });
  }

  // 4. MACD 12/26/9.
  const m = macd(closes);
  const ml = last(m.line);
  const ms = last(m.signal);
  const mh = last(m.hist);
  const mhPrev = last(m.hist, 1);
  if (ml != null && ms != null && mh != null) {
    const cross = recentCross(m.line, m.signal, 5);
    let score = ml > ms ? 0.5 : -0.5;
    if (mhPrev != null) score += mh > mhPrev ? 0.25 : -0.25;
    if (cross) score = cross.dir;
    components.push({
      key: "macd",
      label: "MACD",
      score: clamp(score),
      weight: 1.2,
      detail: cross
        ? `MACD memotong garis sinyal ${cross.dir > 0 ? "ke atas" : "ke bawah"} ${cross.ago} hari lalu`
        : `MACD ${ml > ms ? "di atas" : "di bawah"} sinyal, histogram ${mhPrev != null && mh > mhPrev ? "menguat" : "melemah"}`,
    });
  }

  // 5. Bollinger Bands 20/2.
  const bb = bollinger(closes);
  const up = last(bb.upper);
  const lo = last(bb.lower);
  if (up != null && lo != null && up > lo) {
    const pctB = (close - lo) / (up - lo);
    const score = clamp((0.5 - pctB) * 2);
    components.push({
      key: "bollinger",
      label: "Bollinger",
      score,
      weight: 0.8,
      detail: `%B ${fmt(pctB, 2)} (${pctB < 0 ? "di bawah pita bawah" : pctB > 1 ? "di atas pita atas" : "di dalam pita"})`,
    });
  }

  // 6. Stochastic 14/3/3.
  const st = stochastic(bars);
  const k = last(st.k);
  const d = last(st.d);
  if (k != null && d != null) {
    let score = 0;
    if (k < 20) score = k > d ? 1 : 0.5;
    else if (k > 80) score = k < d ? -1 : -0.5;
    else score = k > d ? 0.2 : -0.2;
    components.push({ key: "stoch", label: "Stochastic", score, weight: 0.8, detail: `%K ${fmt(k, 1)}, %D ${fmt(d, 1)}` });
  }

  // 7. ADX 14: kekuatan tren mengikuti arah DI.
  const a = adx(bars);
  const av = last(a.adx);
  const pdi = last(a.plusDi);
  const mdi = last(a.minusDi);
  if (av != null && pdi != null && mdi != null) {
    const dir = pdi >= mdi ? 1 : -1;
    const score = av < 20 ? 0 : dir * Math.min(1, av / 40);
    components.push({
      key: "adx",
      label: "ADX",
      score,
      weight: 1,
      detail: `ADX ${fmt(av, 1)} (${av < 20 ? "tren lemah" : av < 40 ? "tren sedang" : "tren kuat"}), ${dir > 0 ? "+DI" : "-DI"} dominan`,
    });
  }

  // 8. Volume relatif terhadap rata-rata 20 hari.
  const vols = bars.map((b) => b.volume ?? 0);
  if (vols.some((v) => v > 0)) {
    const avgVol = last(sma(vols, 20));
    const v = vols.at(-1) ?? 0;
    const prev = closes.at(-2) ?? close;
    if (avgVol && avgVol > 0) {
      const ratio = v / avgVol;
      const dir = close >= prev ? 1 : -1;
      const score = ratio >= 1.5 ? dir * 0.8 : ratio >= 1 ? dir * 0.3 : 0;
      components.push({
        key: "volume",
        label: "Volume",
        score,
        weight: 0.7,
        detail: `Volume ${fmt(ratio, 2)}x rata-rata 20 hari saat harga ${dir > 0 ? "naik" : "turun"}`,
      });
    }
  }

  const totalWeight = components.reduce((s, c) => s + c.weight, 0);
  const score = totalWeight ? components.reduce((s, c) => s + c.score * c.weight, 0) / totalWeight : 0;
  const rounded = Math.round(score * 100) / 100;
  return { score: rounded, verdict: verdictOf(rounded), components, asOf: bars.at(-1)?.date ?? null, close };
}
