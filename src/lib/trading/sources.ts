import "server-only";
import { cachedCall, httpJson, withFallback, type ApiOutcome } from "@/lib/api/client";
import { TTL, untilNextUtcDay } from "@/lib/api/services";
import { parseYahooChart, quoteFrom, type ChartData, type Quote, type YahooChart } from "./yahoo";

export type { ChartData, Quote };

/**
 * Sumber data pasar. Saham IDX memakai endpoint chart Yahoo Finance (tidak resmi) dengan cache
 * agresif; saham AS memakai Finnhub/Twelve Data/Alpha Vantage; crypto memakai CoinGecko dan Binance.
 */

type Opts = { force?: boolean; cacheOnly?: boolean };

const BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

// Yahoo Finance chart (IDX utama, cadangan saham AS)
export function yahooChart(symbol: string, opts: Opts = {}): Promise<ApiOutcome<ChartData>> {
  return cachedCall<ChartData>({
    service: "yahoo",
    cacheKey: `chart:${symbol}:1d:2y`,
    ttlMs: TTL.idxChart,
    force: opts.force,
    cacheOnly: opts.cacheOnly,
    fetcher: async () => {
      const { status, data } = await httpJson<YahooChart>(
        `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=2y&interval=1d&includePrePost=false`,
        { headers: { "User-Agent": BROWSER_UA } },
      );
      if (status !== 200) return { ok: false, status, error: data?.chart?.error?.description ?? `HTTP ${status}` };
      const parsed = parseYahooChart(data);
      if (!parsed) return { ok: false, status: 404, error: "Simbol tidak ditemukan atau data kosong" };
      return { ok: true, data: parsed };
    },
  });
}

// ---------------------------------------------------------------------------
// Saham AS
// ---------------------------------------------------------------------------
export function usQuote(symbol: string, opts: Opts = {}): Promise<ApiOutcome<Quote>> {
  return withFallback<Quote>([
    () =>
      cachedCall<Quote>({
        service: "finnhub",
        cacheKey: `quote:${symbol}`,
        ttlMs: TTL.price,
        ...opts,
        fetcher: async (key) => {
          const { status, data } = await httpJson<{ c?: number; pc?: number; t?: number }>(
            `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}`,
            { headers: { "X-Finnhub-Token": key ?? "" } },
          );
          if (status !== 200 || !data?.c) return { ok: false, status: status === 200 ? 404 : status, error: `HTTP ${status}` };
          return { ok: true, data: quoteFrom(data.c, data.pc ?? null, "USD", data.t ? new Date(data.t * 1000).toISOString() : null) };
        },
      }),
    () =>
      cachedCall<Quote>({
        service: "twelvedata",
        cacheKey: `quote:${symbol}`,
        ttlMs: TTL.price,
        ...opts,
        fetcher: async (key) => {
          const { status, data } = await httpJson<{ close?: string; previous_close?: string; currency?: string; timestamp?: number; status?: string; message?: string }>(
            `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(symbol)}`,
            { headers: { Authorization: `apikey ${key ?? ""}` } },
          );
          if (status !== 200 || data?.status === "error" || !data?.close) return { ok: false, status: data?.status === "error" ? 400 : status, error: data?.message ?? `HTTP ${status}` };
          return { ok: true, data: quoteFrom(Number(data.close), data.previous_close ? Number(data.previous_close) : null, data.currency ?? "USD", data.timestamp ? new Date(data.timestamp * 1000).toISOString() : null) };
        },
      }),
  ]);
}

export function usDaily(symbol: string, opts: Opts = {}): Promise<ApiOutcome<ChartData>> {
  const ttl = untilNextUtcDay(new Date());
  return withFallback<ChartData>([
    () =>
      cachedCall<ChartData>({
        service: "twelvedata",
        cacheKey: `daily:${symbol}`,
        ttlMs: ttl,
        ...opts,
        fetcher: async (key) => {
          const { status, data } = await httpJson<{ values?: { datetime: string; open: string; high: string; low: string; close: string; volume?: string }[]; status?: string; message?: string }>(
            `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=1day&outputsize=500&order=asc`,
            { headers: { Authorization: `apikey ${key ?? ""}` } },
          );
          if (status !== 200 || data?.status === "error" || !data?.values?.length) return { ok: false, status: data?.status === "error" ? 400 : status, error: data?.message ?? `HTTP ${status}` };
          const bars = data.values.map((v) => ({ date: v.datetime.slice(0, 10), open: +v.open, high: +v.high, low: +v.low, close: +v.close, volume: v.volume ? +v.volume : null }));
          const lastBar = bars.at(-1)!;
          return { ok: true, data: { bars, quote: quoteFrom(lastBar.close, bars.at(-2)?.close ?? null, "USD", null) } };
        },
      }),
    () =>
      cachedCall<ChartData>({
        service: "alphavantage",
        cacheKey: `daily:${symbol}`,
        ttlMs: ttl,
        ...opts,
        fetcher: async (key) => {
          const { status, data } = await httpJson<Record<string, Record<string, Record<string, string>> | string>>(
            `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&outputsize=compact&symbol=${encodeURIComponent(symbol)}&apikey=${encodeURIComponent(key ?? "")}`,
          );
          const series = data?.["Time Series (Daily)"] as Record<string, Record<string, string>> | undefined;
          if (status !== 200 || !series) return { ok: false, status: data?.Note || data?.Information ? 429 : status, error: String(data?.Note ?? data?.Information ?? `HTTP ${status}`).slice(0, 200) };
          const bars = Object.entries(series)
            .map(([d, v]) => ({ date: d, open: +v["1. open"], high: +v["2. high"], low: +v["3. low"], close: +v["4. close"], volume: +v["5. volume"] }))
            .sort((a, b) => a.date.localeCompare(b.date));
          return { ok: true, data: { bars, quote: quoteFrom(bars.at(-1)!.close, bars.at(-2)?.close ?? null, "USD", null) } };
        },
      }),
    () => yahooChart(symbol, opts),
  ]);
}

// ---------------------------------------------------------------------------
// Crypto
// ---------------------------------------------------------------------------
export type CryptoQuotes = Record<string, Quote>;

/** Harga banyak koin dalam satu panggilan CoinGecko; cadangan Binance ticker 24 jam. */
export function cryptoQuotes(
  items: { binance: string; coingecko: string | null }[],
  opts: Opts = {},
): Promise<ApiOutcome<CryptoQuotes>> {
  const ids = [...new Set(items.map((i) => i.coingecko).filter((x): x is string => Boolean(x)))].sort();
  const symbols = [...new Set(items.map((i) => i.binance))].sort();
  const attempts: (() => Promise<ApiOutcome<CryptoQuotes>>)[] = [];
  if (ids.length === items.length) {
    attempts.push(() =>
      cachedCall<CryptoQuotes>({
        service: "coingecko",
        cacheKey: `simple:${ids.join(",")}`,
        ttlMs: TTL.price,
        ...opts,
        fetcher: async (key) => {
          const { status, data } = await httpJson<Record<string, { usd?: number; usd_24h_change?: number; last_updated_at?: number }>>(
            `https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(",")}&vs_currencies=usd&include_24hr_change=true&include_last_updated_at=true`,
            { headers: { "x-cg-demo-api-key": key ?? "" } },
          );
          if (status !== 200 || !data) return { ok: false, status, error: `HTTP ${status}` };
          const out: CryptoQuotes = {};
          for (const it of items) {
            const d = it.coingecko ? data[it.coingecko] : undefined;
            if (!d?.usd) continue;
            const pct = d.usd_24h_change != null ? d.usd_24h_change / 100 : null;
            const prev = pct != null ? d.usd / (1 + pct) : null;
            out[it.binance] = { ...quoteFrom(d.usd, prev, "USD", d.last_updated_at ? new Date(d.last_updated_at * 1000).toISOString() : null), changePct: pct };
          }
          return { ok: true, data: out };
        },
      }),
    );
  }
  attempts.push(() =>
    cachedCall<CryptoQuotes>({
      service: "binance",
      cacheKey: `ticker:${symbols.join(",")}`,
      ttlMs: TTL.price,
      cost: 2 * Math.min(symbols.length, 20) + (symbols.length > 20 ? 40 : 0),
      ...opts,
      fetcher: async () => {
        const { status, data } = await httpJson<{ symbol: string; lastPrice: string; prevClosePrice: string; closeTime: number }[]>(
          `https://data-api.binance.vision/api/v3/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(symbols))}`,
        );
        if (status !== 200 || !Array.isArray(data)) return { ok: false, status, error: `HTTP ${status}` };
        const out: CryptoQuotes = {};
        for (const t of data) out[t.symbol] = quoteFrom(+t.lastPrice, +t.prevClosePrice, "USD", new Date(t.closeTime).toISOString());
        return { ok: true, data: out };
      },
    }),
  );
  return withFallback(attempts);
}

export function cryptoDaily(symbol: string, opts: Opts = {}): Promise<ApiOutcome<ChartData>> {
  return cachedCall<ChartData>({
    service: "binance",
    cacheKey: `klines:${symbol}:1d`,
    ttlMs: untilNextUtcDay(new Date()),
    cost: 2,
    ...opts,
    fetcher: async () => {
      const { status, data } = await httpJson<(string | number)[][]>(
        `https://data-api.binance.vision/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=1d&limit=500`,
      );
      if (status !== 200 || !Array.isArray(data) || !data.length) return { ok: false, status, error: `HTTP ${status}` };
      const bars = data.map((k) => ({
        date: new Date(Number(k[0])).toISOString().slice(0, 10),
        open: +k[1],
        high: +k[2],
        low: +k[3],
        close: +k[4],
        volume: +k[5],
      }));
      return { ok: true, data: { bars, quote: quoteFrom(bars.at(-1)!.close, bars.at(-2)?.close ?? null, "USD", null) } };
    },
  });
}

/** Peta simbol crypto umum ke ID CoinGecko. */
export const COINGECKO_IDS: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  BNB: "binancecoin",
  SOL: "solana",
  XRP: "ripple",
  ADA: "cardano",
  DOGE: "dogecoin",
  TRX: "tron",
  TON: "the-open-network",
  AVAX: "avalanche-2",
  DOT: "polkadot",
  LINK: "chainlink",
  MATIC: "matic-network",
  POL: "polygon-ecosystem-token",
  LTC: "litecoin",
  SHIB: "shiba-inu",
  ATOM: "cosmos",
  NEAR: "near",
  SUI: "sui",
  APT: "aptos",
};
