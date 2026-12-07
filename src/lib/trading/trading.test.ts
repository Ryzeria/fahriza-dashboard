import { test } from "node:test";
import assert from "node:assert/strict";
import { adx, bollinger, ema, macd, rsi, sma, stochastic, type Bar } from "./indicators";
import { computeSignals, verdictOf } from "./signals";
import { runBacktest, strategySignals } from "./backtest";
import { mergeBars, normalizeIdxSymbol, parsePriceCsv, portfolioFromTrades } from "./portfolio";
import { parseYahooChart } from "./yahoo";

const day = (i: number) => new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10);
const barsFrom = (closes: number[], vol = 1000): Bar[] =>
  closes.map((c, i) => ({ date: day(i), open: c, high: c * 1.01, low: c * 0.99, close: c, volume: vol }));

test("SMA dan EMA", () => {
  assert.deepEqual(sma([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]);
  const e = ema([1, 2, 3, 4, 5], 3);
  assert.equal(e[2], 2);
  assert.equal(e[3], 3); // 4*0.5 + 2*0.5
  assert.equal(e[4], 4);
});

test("RSI: naik terus 100, turun terus 0, datar 50", () => {
  const up = Array.from({ length: 30 }, (_, i) => 100 + i);
  assert.equal(rsi(up).at(-1), 100);
  assert.equal(rsi(up.slice().reverse()).at(-1), 0);
  assert.equal(rsi(new Array(30).fill(10)).at(-1), 50);
});

test("RSI Wilder sesuai contoh perhitungan klasik (14 periode)", () => {
  // Data contoh Wilder/StockCharts: RSI hari ke-15 sekitar 70,53
  const closes = [44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.1, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28];
  const r = rsi(closes, 14).at(-1) as number;
  assert.ok(Math.abs(r - 70.53) < 0.1, `RSI ${r}`);
});

test("MACD, Bollinger, Stochastic, ADX pada data datar", () => {
  const flat = new Array(60).fill(50);
  assert.equal(macd(flat).line.at(-1), 0);
  const bb = bollinger(flat);
  assert.equal(bb.upper.at(-1), 50);
  assert.equal(bb.lower.at(-1), 50);
  const st = stochastic(barsFrom(flat));
  assert.ok(Math.abs((st.k.at(-1) as number) - 50) < 1e-9);
  const trend = barsFrom(Array.from({ length: 80 }, (_, i) => 100 + i * 2));
  const a = adx(trend);
  assert.ok((a.adx.at(-1) as number) > 40);
  assert.ok((a.plusDi.at(-1) as number) > (a.minusDi.at(-1) as number));
});

test("Sinyal gabungan: komponen tren mengikuti arah, osilator membaca jenuh beli/jual", () => {
  const up = barsFrom(Array.from({ length: 220 }, (_, i) => 1000 + i * 5 + (i % 3) * 2));
  const down = barsFrom(Array.from({ length: 220 }, (_, i) => 3000 - i * 5 - (i % 3) * 2));
  const su = computeSignals(up);
  const sd = computeSignals(down);
  assert.ok(su.components.length >= 6);
  assert.ok(su.components.find((c) => c.key === "trend")!.score > 0);
  assert.ok(sd.components.find((c) => c.key === "trend")!.score < 0);
  assert.ok(su.components.find((c) => c.key === "adx")!.score > 0);
  assert.ok(su.components.find((c) => c.key === "rsi")!.score < 0); // naik terus: jenuh beli
  assert.ok(sd.components.find((c) => c.key === "rsi")!.score > 0); // turun terus: jenuh jual
  assert.ok(su.score >= -1 && su.score <= 1);
  assert.equal(computeSignals(barsFrom([1, 2, 3])).verdict, "neutral");
  assert.equal(verdictOf(0.6), "strong_buy");
  assert.equal(verdictOf(-0.2), "sell");
});

test("Backtest: eksekusi di pembukaan hari berikutnya, lot IDX, biaya", () => {
  // Turun lalu naik: persilangan SMA 2/4 memberi satu sinyal beli.
  const closes = [100, 98, 96, 94, 92, 90, 95, 100, 105, 110, 115, 120];
  const bars = barsFrom(closes);
  const sig = strategySignals(bars, { kind: "sma_cross", fast: 2, slow: 4 });
  const buyAt = sig.indexOf(1);
  assert.ok(buyAt > 0);
  const r = runBacktest(bars, { kind: "sma_cross", fast: 2, slow: 4 }, { initialCapital: 10_000_000, buyFeePct: 0.15, sellFeePct: 0.25, lotSize: 100 });
  assert.equal(r.trades.length, 1);
  assert.equal(r.trades[0].entryDate, bars[buyAt + 1].date);
  assert.equal(r.trades[0].quantity % 100, 0);
  assert.ok(r.totalReturn > 0);
  assert.equal(r.maxDrawdown >= 0, true);
  assert.equal(r.equity.length, bars.length);
  assert.ok(Math.abs(r.buyHoldReturn - 0.2) < 1e-9);
});

test("Portofolio biaya rata-rata dan laba terealisasi", () => {
  const p = portfolioFromTrades(1_000_000, [
    { symbol: "BBCA.JK", side: "buy", quantity: 100, price: 9000, fee: 1350, executed_at: "2026-01-01" },
    { symbol: "BBCA.JK", side: "buy", quantity: 100, price: 9200, fee: 1380, executed_at: "2026-01-02" },
    { symbol: "BBCA.JK", side: "sell", quantity: 100, price: 9500, fee: 2375, executed_at: "2026-01-03" },
  ]);
  const pos = p.positions[0];
  assert.equal(pos.quantity, 100);
  assert.equal(Math.round(pos.avgCost * 100) / 100, 9113.65);
  assert.equal(Math.round(p.realized), Math.round(950000 - 2375 - 911365));
  assert.equal(Math.round(p.cash), Math.round(1_000_000 - 901350 - 921380 + 947625));
});

test("CSV harga harian: format Yahoo dan format Indonesia", () => {
  const yahoo = parsePriceCsv("Date,Open,High,Low,Close,Adj Close,Volume\n2026-01-02,9000,9100,8950,9050,9050,1000000\n2026-01-05,9050,9200,9000,9150,9150,1200000\nbad,,,,,,\n");
  assert.equal(yahoo.bars.length, 2);
  assert.equal(yahoo.skipped, 1);
  assert.equal(yahoo.bars[1].close, 9150);
  const id = parsePriceCsv("Tanggal;Pembukaan;Tertinggi;Terendah;Penutupan;Volume\n05/01/2026;9.050;9.200;9.000;9.150;1.200.000\n");
  assert.equal(id.bars[0].date, "2026-01-05");
  assert.equal(id.bars[0].close, 9.15 * 1000);
  assert.throws(() => parsePriceCsv("a,b\n1,2"));
  const merged = mergeBars([{ ...yahoo.bars[1], close: 1 }], yahoo.bars);
  assert.equal(merged.length, 2);
  assert.equal(merged[1].close, 1);
  assert.equal(normalizeIdxSymbol(" bbca "), "BBCA.JK");
  assert.equal(normalizeIdxSymbol("TLKM.jk"), "TLKM.JK");
});

test("Parser chart Yahoo: tanggal WIB, nilai null dilewati, kuotasi dari meta", () => {
  const t0 = Date.UTC(2026, 11, 7, 2, 0) / 1000; // 09.00 WIB
  const parsed = parseYahooChart({
    chart: {
      result: [
        {
          meta: { regularMarketPrice: 9150, currency: "IDR", regularMarketTime: t0 + 86400 },
          timestamp: [t0, t0 + 86400, t0 + 2 * 86400],
          indicators: { quote: [{ open: [9000, 9050, null], high: [9100, 9200, null], low: [8950, 9000, null], close: [9050, 9150, null], volume: [100, 200, null] }] },
        },
      ],
    },
  });
  assert.equal(parsed?.bars.length, 2);
  assert.equal(parsed?.bars[0].date, "2026-12-07");
  assert.equal(parsed?.quote?.price, 9150);
  assert.equal(parsed?.quote?.prevClose, 9050);
  assert.equal(parseYahooChart({ chart: { result: [] } }), null);
});

test("Parser chart Yahoo menambah bar hari berjalan dari meta bila belum ada", () => {
  const fri = Date.UTC(2026, 11, 4, 2, 0) / 1000;
  const mon = Date.UTC(2026, 11, 7, 9, 14) / 1000;
  const p = parseYahooChart({
    chart: {
      result: [
        {
          meta: { regularMarketPrice: 6050, regularMarketTime: mon, regularMarketDayHigh: 6125, regularMarketDayLow: 6000, regularMarketVolume: 5 },
          timestamp: [fri - 86400, fri],
          indicators: { quote: [{ open: [6175, 5975], high: [6200, 6100], low: [5925, 5950], close: [5950, 6100], volume: [1, 2] }] },
        },
      ],
    },
  });
  assert.equal(p?.bars.length, 3);
  assert.deepEqual(p?.bars.at(-1), { date: "2026-12-07", open: 6100, high: 6125, low: 6000, close: 6050, volume: 5 });
  assert.equal(p?.quote?.prevClose, 6100);
  assert.ok((p?.quote?.changePct ?? 0) < 0);
});
