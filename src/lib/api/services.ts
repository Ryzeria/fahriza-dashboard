/**
 * Daftar layanan API eksternal beserta batas paket gratisnya.
 * `official` menyalin batas resmi dari dokumentasi penyedia (dicek 7 Desember 2026),
 * sedangkan `limits` adalah batas yang ditegakkan aplikasi, sedikit di bawah batas resmi
 * agar selalu tersisa ruang aman.
 */

export type WindowKind = "minute" | "hour" | "day" | "week" | "month";

export type ServiceId =
  | "elsevier"
  | "usda"
  | "twelvedata"
  | "alphavantage"
  | "finnhub"
  | "coingecko"
  | "off_product"
  | "off_search"
  | "crossref"
  | "openalex"
  | "doaj"
  | "binance"
  | "yahoo";

export type QuotaUnit = "permintaan" | "kredit" | "bobot" | "mikro-USD";

export type ServiceLimit = { window: WindowKind; limit: number };

export type ServiceConfig = {
  id: ServiceId;
  name: string;
  /** Nama environment variable API key, persis seperti di Vercel dan .env.local. */
  envKey: string | null;
  /** Jika true, layanan tetap bisa dipakai tanpa key (dengan batas lebih rendah). */
  keyOptional?: boolean;
  unit: QuotaUnit;
  official: string;
  limits: ServiceLimit[];
  /** Batas alternatif bila key opsional diisi. */
  limitsWithKey?: ServiceLimit[];
  docsUrl: string;
};

export const SERVICES: Record<ServiceId, ServiceConfig> = {
  elsevier: {
    id: "elsevier",
    name: "Elsevier Scopus (Serial Title)",
    envKey: "ELSEVIER_API_KEY",
    unit: "permintaan",
    official: "20.000 permintaan per 7 hari, 6 permintaan per detik",
    limits: [
      { window: "minute", limit: 300 },
      { window: "week", limit: 19000 },
    ],
    docsUrl: "https://dev.elsevier.com/api_key_settings.html",
  },
  usda: {
    id: "usda",
    name: "USDA FoodData Central",
    envKey: "USDA_FDC_API_KEY",
    unit: "permintaan",
    official: "1.000 permintaan per jam per IP (melewati batas memblokir key selama 1 jam)",
    limits: [{ window: "hour", limit: 900 }],
    docsUrl: "https://fdc.nal.usda.gov/api-guide",
  },
  twelvedata: {
    id: "twelvedata",
    name: "Twelve Data",
    envKey: "TWELVE_DATA_API_KEY",
    unit: "kredit",
    official: "8 kredit per menit dan 800 kredit per hari (reset tengah malam UTC), 1 kredit per simbol",
    limits: [
      { window: "minute", limit: 8 },
      { window: "day", limit: 780 },
    ],
    docsUrl: "https://twelvedata.com/pricing",
  },
  alphavantage: {
    id: "alphavantage",
    name: "Alpha Vantage",
    envKey: "ALPHA_VANTAGE_API_KEY",
    unit: "permintaan",
    official: "25 permintaan per hari (aplikasi juga membatasi 5 per menit)",
    limits: [
      { window: "minute", limit: 5 },
      { window: "day", limit: 24 },
    ],
    docsUrl: "https://www.alphavantage.co/support/",
  },
  finnhub: {
    id: "finnhub",
    name: "Finnhub",
    envKey: "FINNHUB_API_KEY",
    unit: "permintaan",
    official: "60 permintaan per menit (candle saham termasuk fitur premium)",
    limits: [{ window: "minute", limit: 55 }],
    docsUrl: "https://finnhub.io/pricing",
  },
  coingecko: {
    id: "coingecko",
    name: "CoinGecko Demo",
    envKey: "COINGECKO_DEMO_API_KEY",
    unit: "permintaan",
    official: "10.000 kredit per bulan, sekitar 30 permintaan per menit",
    limits: [
      { window: "minute", limit: 25 },
      { window: "month", limit: 9500 },
    ],
    docsUrl: "https://www.coingecko.com/en/api/pricing",
  },
  off_product: {
    id: "off_product",
    name: "Open Food Facts (produk)",
    envKey: null,
    unit: "permintaan",
    official: "100 permintaan baca produk per menit per IP",
    limits: [{ window: "minute", limit: 90 }],
    docsUrl: "https://openfoodfacts.github.io/openfoodfacts-server/api/",
  },
  off_search: {
    id: "off_search",
    name: "Open Food Facts (pencarian)",
    envKey: null,
    unit: "permintaan",
    official: "10 permintaan pencarian per menit per IP",
    limits: [{ window: "minute", limit: 9 }],
    docsUrl: "https://openfoodfacts.github.io/openfoodfacts-server/api/",
  },
  crossref: {
    id: "crossref",
    name: "Crossref",
    envKey: null,
    unit: "permintaan",
    official: "Polite pool (dengan mailto): 10 permintaan/detik untuk satu DOI, 3/detik untuk daftar; tanpa kuota harian",
    limits: [{ window: "minute", limit: 120 }],
    docsUrl: "https://www.crossref.org/documentation/retrieve-metadata/rest-api/access-and-authentication/",
  },
  openalex: {
    id: "openalex",
    name: "OpenAlex",
    envKey: "OPENALEX_API_KEY",
    keyOptional: true,
    unit: "mikro-USD",
    official:
      "Anggaran harian: US$0,01 tanpa key, US$1 dengan key gratis; ambil satu record gratis, daftar/filter US$0,10 per 1.000, pencarian US$1 per 1.000; maks 100 permintaan/detik",
    limits: [
      { window: "minute", limit: 600_000 },
      { window: "day", limit: 9_000 },
    ],
    limitsWithKey: [
      { window: "minute", limit: 600_000 },
      { window: "day", limit: 950_000 },
    ],
    docsUrl: "https://developers.openalex.org/api-reference/authentication",
  },
  doaj: {
    id: "doaj",
    name: "DOAJ",
    envKey: null,
    unit: "permintaan",
    official: "2 permintaan per detik untuk semua rute API (burst hingga 5 antrean)",
    limits: [{ window: "minute", limit: 60 }],
    docsUrl: "https://doaj.org/api/docs",
  },
  binance: {
    id: "binance",
    name: "Binance (data publik)",
    envKey: null,
    unit: "bobot",
    official: "6.000 bobot permintaan per menit per IP; klines berbobot 2",
    limits: [{ window: "minute", limit: 3000 }],
    docsUrl: "https://www.binance.com/en/support/articles/360004492232",
  },
  yahoo: {
    id: "yahoo",
    name: "Yahoo Finance chart (tidak resmi)",
    envKey: null,
    unit: "permintaan",
    official: "Endpoint tidak resmi tanpa batas yang dipublikasikan; aplikasi membatasi 20 per menit dan 500 per hari",
    limits: [
      { window: "minute", limit: 20 },
      { window: "day", limit: 500 },
    ],
    docsUrl: "https://finance.yahoo.com/",
  },
};

export const SERVICE_ORDER: ServiceId[] = [
  "elsevier",
  "openalex",
  "crossref",
  "doaj",
  "usda",
  "off_search",
  "off_product",
  "yahoo",
  "coingecko",
  "binance",
  "twelvedata",
  "finnhub",
  "alphavantage",
];

/** Biaya OpenAlex dalam mikro-USD per jenis permintaan. */
export const OPENALEX_COST = { singleton: 0, list: 100, search: 1000 } as const;

export function effectiveLimits(config: ServiceConfig, hasKey: boolean): ServiceLimit[] {
  return hasKey && config.limitsWithKey ? config.limitsWithKey : config.limits;
}

/** Awal jendela kuota dalam UTC, sama dengan fungsi SQL public.api_window_start. */
export function windowStart(kind: WindowKind, at: Date): Date {
  const d = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate(), at.getUTCHours(), at.getUTCMinutes()));
  switch (kind) {
    case "minute":
      return d;
    case "hour":
      d.setUTCMinutes(0);
      return d;
    case "day":
      return new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
    case "week": {
      const day = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
      const offset = (day.getUTCDay() + 6) % 7; // Senin = 0
      day.setUTCDate(day.getUTCDate() - offset);
      return day;
    }
    case "month":
      return new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), 1));
  }
}

export function windowEnd(kind: WindowKind, start: Date): Date {
  const d = new Date(start);
  switch (kind) {
    case "minute":
      d.setUTCMinutes(d.getUTCMinutes() + 1);
      break;
    case "hour":
      d.setUTCHours(d.getUTCHours() + 1);
      break;
    case "day":
      d.setUTCDate(d.getUTCDate() + 1);
      break;
    case "week":
      d.setUTCDate(d.getUTCDate() + 7);
      break;
    case "month":
      d.setUTCMonth(d.getUTCMonth() + 1);
      break;
  }
  return d;
}

export const WINDOW_LABELS: Record<WindowKind, string> = {
  minute: "per menit",
  hour: "per jam",
  day: "per hari",
  week: "per minggu",
  month: "per bulan",
};

/** Umur cache per jenis data, dalam milidetik. */
export const TTL = {
  journal: 14 * 24 * 3600_000,
  scopus: 30 * 24 * 3600_000,
  food: 30 * 24 * 3600_000,
  foodSearch: 7 * 24 * 3600_000,
  citation: 7 * 24 * 3600_000,
  doi: 30 * 24 * 3600_000,
  price: 5 * 60_000,
  intraday: 15 * 60_000,
  /** Chart Yahoo (IDX): cache agresif 6 jam, data lama tetap ditampilkan bila gagal. */
  idxChart: 6 * 3600_000,
} as const;

/** TTL untuk candle harian: berlaku sampai awal hari UTC berikutnya. */
export function untilNextUtcDay(now: Date): number {
  return windowEnd("day", windowStart("day", now)).getTime() - now.getTime();
}

/** Bagian kuota terpakai tertinggi di antara semua jendela (0..1). */
export function usageRatio(limits: ServiceLimit[], used: Partial<Record<WindowKind, number>>): number {
  return limits.reduce((max, l) => Math.max(max, (used[l.window] ?? 0) / l.limit), 0);
}
