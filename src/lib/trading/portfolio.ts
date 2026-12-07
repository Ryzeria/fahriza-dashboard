import { detectDelimiter, parseCsv } from "../research/csv";
import type { Bar } from "./indicators";

export type Market = "idx" | "us" | "crypto";

export const MARKET_LABELS: Record<Market, string> = { idx: "Saham IDX", us: "Saham AS", crypto: "Crypto" };
/** Urutan tampilan: saham Indonesia didahulukan. */
export const MARKET_ORDER: Market[] = ["idx", "us", "crypto"];
export const LOT_SIZE: Record<Market, number> = { idx: 100, us: 1, crypto: 0 };
/** Biaya default per sisi dalam persen (perkiraan umum broker; bisa diubah). */
export const DEFAULT_FEES: Record<Market, { buy: number; sell: number }> = {
  idx: { buy: 0.15, sell: 0.25 },
  us: { buy: 0.1, sell: 0.1 },
  crypto: { buy: 0.1, sell: 0.1 },
};

export function marketOrder(m: string): number {
  const i = MARKET_ORDER.indexOf(m as Market);
  return i < 0 ? 99 : i;
}

/** Simbol IDX dinormalkan ke format Yahoo, misalnya "bbca" menjadi "BBCA.JK". */
export function normalizeIdxSymbol(raw: string): string {
  const s = raw.trim().toUpperCase().replace(/\.JK$/, "");
  return `${s}.JK`;
}

export type TradeRow = { symbol: string; side: string; quantity: number | string; price: number | string; fee: number | string; executed_at: string };
export type Position = { symbol: string; quantity: number; avgCost: number; costBasis: number; realized: number };

/** Posisi dengan metode biaya rata-rata, kas tersisa, dan laba/rugi terealisasi. */
export function portfolioFromTrades(startingCash: number, trades: TradeRow[]) {
  const sorted = [...trades].sort((a, b) => a.executed_at.localeCompare(b.executed_at));
  const pos = new Map<string, Position>();
  let cash = startingCash;
  let realized = 0;
  for (const t of sorted) {
    const q = Number(t.quantity);
    const px = Number(t.price);
    const fee = Number(t.fee) || 0;
    const p = pos.get(t.symbol) ?? { symbol: t.symbol, quantity: 0, avgCost: 0, costBasis: 0, realized: 0 };
    if (t.side === "buy") {
      cash -= q * px + fee;
      p.costBasis += q * px + fee;
      p.quantity += q;
      p.avgCost = p.quantity ? p.costBasis / p.quantity : 0;
    } else {
      const sellQ = Math.min(q, p.quantity);
      const proceeds = sellQ * px - fee;
      cash += proceeds;
      const pnl = proceeds - p.avgCost * sellQ;
      p.realized += pnl;
      realized += pnl;
      p.quantity -= sellQ;
      p.costBasis = p.avgCost * p.quantity;
      if (p.quantity <= 1e-12) {
        p.quantity = 0;
        p.costBasis = 0;
      }
    }
    pos.set(t.symbol, p);
  }
  return { cash, realized, positions: [...pos.values()] };
}

/**
 * CSV harga harian sebagai cadangan manual. Kolom yang dikenali: Date/Tanggal, Open/Pembukaan,
 * High/Tertinggi, Low/Terendah, Close/Penutupan (atau Adj Close), Volume. Pemisah koma atau titik koma.
 */
export function parsePriceCsv(text: string): { bars: Bar[]; skipped: number } {
  const firstLine = text.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0] ?? "";
  // File dengan pemisah titik koma umumnya berformat Indonesia: titik ribuan, koma desimal.
  const idFormat = detectDelimiter(firstLine) === ";";
  const rows = parseCsv(text);
  const header = (rows[0] ?? []).map((h) => h.trim().toLowerCase());
  const col = (...names: string[]) => header.findIndex((h) => names.some((n) => h === n || h.startsWith(n)));
  const iDate = col("date", "tanggal", "time");
  const iOpen = col("open", "pembukaan", "buka");
  const iHigh = col("high", "tertinggi");
  const iLow = col("low", "terendah");
  const iClose = header.findIndex((h) => h === "close" || h === "penutupan" || h === "tutup");
  const iAdj = col("adj close", "adj_close");
  const iVol = col("volume", "vol");
  const closeIdx = iClose >= 0 ? iClose : iAdj;
  if (iDate < 0 || closeIdx < 0) throw new Error("Kolom tanggal dan harga penutupan tidak ditemukan");
  const num = (v: string | undefined) => {
    if (v == null || v.trim() === "" || v.trim() === "-" || /null/i.test(v)) return null;
    let s = v.trim().replace(/\s/g, "");
    if (idFormat) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  };
  const toDate = (v: string) => {
    const s = v.trim();
    let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
    if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    return null;
  };
  const map = new Map<string, Bar>();
  let skipped = 0;
  for (const r of rows.slice(1)) {
    const date = r[iDate] ? toDate(r[iDate]) : null;
    const close = num(r[closeIdx]);
    if (!date || close == null || close <= 0) {
      skipped++;
      continue;
    }
    const open = (iOpen >= 0 ? num(r[iOpen]) : null) ?? close;
    const high = (iHigh >= 0 ? num(r[iHigh]) : null) ?? Math.max(open, close);
    const low = (iLow >= 0 ? num(r[iLow]) : null) ?? Math.min(open, close);
    map.set(date, { date, open, high: Math.max(high, open, close), low: Math.min(low, open, close), close, volume: iVol >= 0 ? num(r[iVol]) : null });
  }
  return { bars: [...map.values()].sort((a, b) => a.date.localeCompare(b.date)), skipped };
}

/** Menggabungkan candle API dan CSV; bila tanggal sama, data API dipakai. */
export function mergeBars(api: Bar[], csv: Bar[]): Bar[] {
  const map = new Map<string, Bar>();
  for (const b of csv) map.set(b.date, b);
  for (const b of api) map.set(b.date, b);
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}
