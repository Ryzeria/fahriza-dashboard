import { bollinger, ema, macd, rsi, sma, type Bar } from "./indicators";

/**
 * Backtest long-only sederhana pada data harian. Sinyal dibaca pada harga penutupan hari t,
 * transaksi dieksekusi pada harga pembukaan hari t+1 agar tidak memakai data masa depan.
 */

export type Strategy =
  | { kind: "sma_cross"; fast: number; slow: number }
  | { kind: "ema_cross"; fast: number; slow: number }
  | { kind: "rsi"; period: number; lower: number; upper: number }
  | { kind: "macd" }
  | { kind: "bollinger"; period: number; mult: number };

export const STRATEGY_LABELS: Record<Strategy["kind"], string> = {
  sma_cross: "Persilangan SMA",
  ema_cross: "Persilangan EMA",
  rsi: "RSI jenuh jual/beli",
  macd: "Persilangan MACD",
  bollinger: "Pantulan Bollinger",
};

export type BacktestOptions = {
  initialCapital: number;
  /** Biaya per transaksi dalam persen (misalnya 0,15 untuk 0,15%). */
  buyFeePct: number;
  sellFeePct: number;
  /** Kelipatan jumlah unit: 100 untuk 1 lot IDX, 1 untuk saham AS, 0 untuk pecahan (crypto). */
  lotSize: number;
};

export type BacktestTrade = {
  entryDate: string;
  entryPrice: number;
  exitDate: string | null;
  exitPrice: number | null;
  quantity: number;
  pnl: number | null;
  returnPct: number | null;
};

export type BacktestResult = {
  trades: BacktestTrade[];
  equity: { date: string; equity: number; buyHold: number }[];
  finalEquity: number;
  totalReturn: number;
  buyHoldReturn: number;
  cagr: number | null;
  maxDrawdown: number;
  winRate: number | null;
  profitFactor: number | null;
  exposure: number;
  sharpe: number | null;
};

/** Posisi yang diinginkan per bar: 1 = pegang, 0 = keluar, null = tetap seperti sebelumnya. */
export function strategySignals(bars: Bar[], s: Strategy): (0 | 1 | null)[] {
  const c = bars.map((b) => b.close);
  const out: (0 | 1 | null)[] = new Array(bars.length).fill(null);
  const cross = (a: (number | null)[], b: (number | null)[]) => {
    for (let i = 1; i < bars.length; i++) {
      const [a0, b0, a1, b1] = [a[i - 1], b[i - 1], a[i], b[i]];
      if (a0 == null || b0 == null || a1 == null || b1 == null) continue;
      if (a0 <= b0 && a1 > b1) out[i] = 1;
      else if (a0 >= b0 && a1 < b1) out[i] = 0;
    }
  };
  switch (s.kind) {
    case "sma_cross":
      cross(sma(c, s.fast), sma(c, s.slow));
      break;
    case "ema_cross":
      cross(ema(c, s.fast), ema(c, s.slow));
      break;
    case "macd": {
      const m = macd(c);
      cross(m.line, m.signal);
      break;
    }
    case "rsi": {
      const r = rsi(c, s.period);
      for (let i = 0; i < bars.length; i++) {
        const v = r[i];
        if (v == null) continue;
        if (v < s.lower) out[i] = 1;
        else if (v > s.upper) out[i] = 0;
      }
      break;
    }
    case "bollinger": {
      const bb = bollinger(c, s.period, s.mult);
      for (let i = 0; i < bars.length; i++) {
        const lo = bb.lower[i];
        const mid = bb.mid[i];
        if (lo == null || mid == null) continue;
        if (c[i] < lo) out[i] = 1;
        else if (c[i] > mid) out[i] = 0;
      }
      break;
    }
  }
  return out;
}

function units(cash: number, price: number, feePct: number, lot: number): number {
  const affordable = cash / (price * (1 + feePct / 100));
  if (lot <= 0) return Math.floor(affordable * 1e8) / 1e8;
  return Math.floor(affordable / lot) * lot;
}

export function runBacktest(bars: Bar[], strategy: Strategy, opt: BacktestOptions): BacktestResult {
  const signals = strategySignals(bars, strategy);
  let cash = opt.initialCapital;
  let qty = 0;
  let open: BacktestTrade | null = null;
  let entryCost = 0;
  let barsInMarket = 0;
  const trades: BacktestTrade[] = [];
  const equity: BacktestResult["equity"] = [];
  const firstPrice = bars[0]?.open || bars[0]?.close || 1;
  const bhQty = opt.initialCapital / firstPrice;

  for (let i = 0; i < bars.length; i++) {
    const bar = bars[i];
    const want = i > 0 ? signals[i - 1] : null;
    const px = bar.open || bar.close;
    if (want === 1 && qty === 0) {
      const q = units(cash, px, opt.buyFeePct, opt.lotSize);
      if (q > 0) {
        const cost = q * px * (1 + opt.buyFeePct / 100);
        cash -= cost;
        qty = q;
        entryCost = cost;
        open = { entryDate: bar.date, entryPrice: px, exitDate: null, exitPrice: null, quantity: q, pnl: null, returnPct: null };
        trades.push(open);
      }
    } else if (want === 0 && qty > 0 && open) {
      const proceeds = qty * px * (1 - opt.sellFeePct / 100);
      cash += proceeds;
      open.exitDate = bar.date;
      open.exitPrice = px;
      open.pnl = proceeds - entryCost;
      open.returnPct = (proceeds - entryCost) / entryCost;
      qty = 0;
      open = null;
    }
    if (qty > 0) barsInMarket++;
    equity.push({ date: bar.date, equity: cash + qty * bar.close, buyHold: bhQty * bar.close });
  }

  const finalEquity = equity.at(-1)?.equity ?? opt.initialCapital;
  const closed = trades.filter((t) => t.pnl != null);
  const wins = closed.filter((t) => (t.pnl as number) > 0);
  const grossWin = wins.reduce((a, t) => a + (t.pnl as number), 0);
  const grossLoss = closed.filter((t) => (t.pnl as number) <= 0).reduce((a, t) => a - (t.pnl as number), 0);

  let peak = -Infinity;
  let maxDd = 0;
  for (const e of equity) {
    peak = Math.max(peak, e.equity);
    if (peak > 0) maxDd = Math.max(maxDd, (peak - e.equity) / peak);
  }
  const rets: number[] = [];
  for (let i = 1; i < equity.length; i++) if (equity[i - 1].equity > 0) rets.push(equity[i].equity / equity[i - 1].equity - 1);
  const mean = rets.reduce((a, b) => a + b, 0) / (rets.length || 1);
  const sd = Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / (rets.length || 1));
  const days = bars.length > 1 ? (Date.parse(bars.at(-1)!.date) - Date.parse(bars[0].date)) / 86_400_000 : 0;
  const totalReturn = finalEquity / opt.initialCapital - 1;

  return {
    trades,
    equity,
    finalEquity,
    totalReturn,
    buyHoldReturn: bars.length ? bars.at(-1)!.close / firstPrice - 1 : 0,
    cagr: days >= 30 ? Math.pow(finalEquity / opt.initialCapital, 365 / days) - 1 : null,
    maxDrawdown: maxDd,
    winRate: closed.length ? wins.length / closed.length : null,
    profitFactor: grossLoss > 0 ? grossWin / grossLoss : closed.length ? null : null,
    exposure: bars.length ? barsInMarket / bars.length : 0,
    sharpe: sd > 0 ? (mean / sd) * Math.sqrt(252) : null,
  };
}
