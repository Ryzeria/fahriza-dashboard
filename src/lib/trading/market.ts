import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Row } from "@/lib/supabase/types";
import type { ApiOutcome } from "@/lib/api/client";
import type { Bar } from "./indicators";
import { mergeBars } from "./portfolio";
import { computeSignals, type SignalResult } from "./signals";
import { cryptoDaily, cryptoQuotes, usDaily, usQuote, yahooChart, type ChartData, type Quote } from "./sources";

type Watch = Row<"watchlist">;
type Opts = { force?: boolean; cacheOnly?: boolean };

export type SymbolData = {
  bars: Bar[];
  quote: Quote | null;
  csvBars: number;
  source: string | null;
  fetchedAt: string | null;
  stale: boolean;
  notice: string | null;
};

const SOURCE_NAMES: Record<string, string> = {
  yahoo: "Yahoo Finance",
  twelvedata: "Twelve Data",
  alphavantage: "Alpha Vantage",
  finnhub: "Finnhub",
  coingecko: "CoinGecko",
  binance: "Binance",
};

/** Candle harian + kuotasi untuk satu simbol, digabung dengan data CSV cadangan. */
export async function symbolData(item: Watch, opts: Opts = {}): Promise<SymbolData> {
  const supabase = await createClient();
  const { data: csvRows } = await supabase
    .from("price_bars")
    .select("bar_date, open, high, low, close, volume")
    .eq("watchlist_id", item.id)
    .order("bar_date");
  const csv: Bar[] = (csvRows ?? []).map((r) => ({
    date: r.bar_date,
    open: Number(r.open),
    high: Number(r.high),
    low: Number(r.low),
    close: Number(r.close),
    volume: r.volume == null ? null : Number(r.volume),
  }));

  let out: ApiOutcome<ChartData>;
  if (item.market === "idx") out = await yahooChart(item.provider_symbol, opts);
  else if (item.market === "crypto") out = await cryptoDaily(item.provider_symbol, opts);
  else out = await usDaily(item.provider_symbol, opts);

  const apiBars = out.ok ? out.data.bars : [];
  const bars = mergeBars(apiBars, csv);
  let quote = out.ok ? out.data.quote : null;
  if (!quote && bars.length) {
    const lastBar = bars.at(-1)!;
    const prev = bars.at(-2)?.close ?? null;
    quote = { price: lastBar.close, prevClose: prev, change: prev != null ? lastBar.close - prev : null, changePct: prev ? (lastBar.close - prev) / prev : null, currency: item.currency, time: `${lastBar.date}T00:00:00Z` };
  }
  let notice: string | null = null;
  if (!out.ok) {
    notice = csv.length
      ? `${out.error} Memakai ${csv.length} bar dari CSV yang diimpor (terakhir ${csv.at(-1)!.date}).`
      : opts.cacheOnly
        ? null
        : `${out.error} Impor CSV harga harian bila sumber data tidak tersedia.`;
  } else if (out.notice) notice = out.notice;
  return {
    bars,
    quote,
    csvBars: csv.length,
    source: out.ok ? SOURCE_NAMES[out.service] ?? out.service : csv.length ? "CSV" : null,
    fetchedAt: out.ok ? out.fetchedAt : null,
    stale: out.ok ? out.source === "stale" : Boolean(csv.length),
    notice,
  };
}

export type QuoteInfo = {
  quote: Quote | null;
  fetchedAt: string | null;
  stale: boolean;
  source: string | null;
  notice: string | null;
  signal: Pick<SignalResult, "score" | "verdict"> | null;
};

function signalOf(bars: Bar[] | undefined): QuoteInfo["signal"] {
  if (!bars || bars.length < 30) return null;
  const s = computeSignals(bars);
  return { score: s.score, verdict: s.verdict };
}

/**
 * Kuotasi untuk seluruh watchlist. IDX memakai chart Yahoo yang sama dengan halaman detail
 * (satu panggilan berisi harga dan candle), crypto satu panggilan gabungan, saham AS per simbol.
 */
export async function watchlistQuotes(items: Watch[], opts: Opts & { freshIds?: string[] } = {}): Promise<Record<string, QuoteInfo>> {
  const result: Record<string, QuoteInfo> = {};
  const crypto = items.filter((i) => i.market === "crypto");
  const tasks: Promise<void>[] = items
    .filter((i) => i.market !== "crypto")
    .map(async (i) => {
      let signal: QuoteInfo["signal"] = null;
      let out: ApiOutcome<ChartData> | ApiOutcome<Quote>;
      // Simbol yang baru saja diambil di halaman detail tidak perlu dipaksa ulang.
      const itemOpts = { ...opts, force: opts.force && !opts.freshIds?.includes(i.id) };
      if (i.market === "idx") {
        const chart = await yahooChart(i.provider_symbol, itemOpts);
        if (chart.ok) signal = signalOf(chart.data.bars);
        out = chart;
      } else {
        out = await usQuote(i.provider_symbol, itemOpts);
        // Sinyal hanya dari candle yang sudah ada di cache: tidak menambah pemakaian kuota.
        const daily = await usDaily(i.provider_symbol, { cacheOnly: true });
        if (daily.ok) signal = signalOf(daily.data.bars);
      }
      const quote = out.ok ? ("bars" in out.data ? (out.data as ChartData).quote : (out.data as Quote)) : null;
      result[i.id] = {
        signal,
        quote,
        fetchedAt: out.ok ? out.fetchedAt : null,
        stale: out.ok && out.source === "stale",
        source: out.ok ? (SOURCE_NAMES[out.service] ?? out.service) : null,
        notice: out.ok ? (out.notice ?? null) : out.error,
      };
    });
  if (crypto.length) {
    tasks.push(
      (async () => {
        const out = await cryptoQuotes(
          crypto.map((c) => ({ binance: c.provider_symbol, coingecko: c.alt_symbol })),
          opts,
        );
        for (const c of crypto) {
          const daily = await cryptoDaily(c.provider_symbol, { cacheOnly: true });
          result[c.id] = {
            signal: daily.ok ? signalOf(daily.data.bars) : null,
            quote: out.ok ? (out.data[c.provider_symbol] ?? null) : null,
            fetchedAt: out.ok ? out.fetchedAt : null,
            stale: out.ok && out.source === "stale",
            source: out.ok ? (SOURCE_NAMES[out.service] ?? out.service) : null,
            notice: out.ok ? (out.notice ?? null) : out.error,
          };
        }
      })(),
    );
  }
  await Promise.all(tasks);
  return result;
}
