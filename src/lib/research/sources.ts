import "server-only";
import { cachedCall, contactEmail, httpJson, reportedFromHeaders, serviceKey, withFallback, type ApiOutcome } from "@/lib/api/client";
import { OPENALEX_COST, TTL } from "@/lib/api/services";
import { normalizeIssn } from "./issn";

/**
 * Sumber data jurnal dan sitasi. Semua panggilan lewat lapisan API terpusat
 * (cache di Supabase, penghitung kuota, dan data lama bila kuota habis).
 */

type Opts = { force?: boolean };

function openAlexParams(extra: Record<string, string>): URLSearchParams {
  const params = new URLSearchParams(extra);
  const key = serviceKey("openalex");
  if (key) params.set("api_key", key);
  return params;
}

export type JournalCandidate = {
  title: string;
  issn: string | null;
  eissn: string | null;
  issns: string[];
  publisher: string | null;
  openAccess: boolean | null;
  inDoaj: boolean | null;
  apcUsd: number | null;
  homepage: string | null;
  hIndex: number | null;
  source: "openalex" | "local";
};

type OpenAlexSource = {
  display_name: string;
  issn_l: string | null;
  issn: string[] | null;
  host_organization_name: string | null;
  is_oa: boolean | null;
  is_in_doaj: boolean | null;
  apc_usd: number | null;
  homepage_url: string | null;
  type: string | null;
  summary_stats?: { h_index?: number };
};

function fromOpenAlex(s: OpenAlexSource): JournalCandidate {
  const issns = (s.issn ?? []).map((i) => normalizeIssn(i)).filter((v): v is string => Boolean(v));
  return {
    title: s.display_name,
    issn: issns[0] ?? normalizeIssn(s.issn_l),
    eissn: issns[1] ?? null,
    issns,
    publisher: s.host_organization_name,
    openAccess: s.is_oa,
    inDoaj: s.is_in_doaj,
    apcUsd: s.apc_usd,
    homepage: s.homepage_url,
    hIndex: s.summary_stats?.h_index ?? null,
    source: "openalex",
  };
}

/** Pencarian jurnal di OpenAlex berdasarkan nama atau ISSN (memakai filter agar biayanya murah). */
export function searchOpenAlex(query: string, issn?: string | null, opts: Opts = {}): Promise<ApiOutcome<JournalCandidate[]>> {
  const filter = issn ? `issn:${issn}` : `display_name.search:${query.replace(/[,|:]/g, " ").trim()},type:journal`;
  return cachedCall<JournalCandidate[]>({
    service: "openalex",
    cacheKey: `sources:${issn ?? query.trim().toLowerCase()}`,
    ttlMs: TTL.journal,
    cost: OPENALEX_COST.list,
    force: opts.force,
    fetcher: async () => {
      const { status, data, headers } = await httpJson<{ results?: OpenAlexSource[] }>(
        `https://api.openalex.org/sources?${openAlexParams({ filter, "per-page": "8" })}`,
      );
      if (status !== 200 || !data) return { ok: false, status, error: `HTTP ${status}`, reported: reportedFromHeaders(headers) };
      return { ok: true, data: (data.results ?? []).map(fromOpenAlex), reported: reportedFromHeaders(headers) };
    },
  });
}

export type ScopusInfo = {
  indexed: boolean | null; // null = tidak bisa dipastikan (tanpa API key / galat)
  title?: string;
  publisher?: string | null;
  coverage?: string | null;
  sourceId?: string | null;
  sjr?: number | null;
  sjrYear?: number | null;
  citeScore?: number | null;
  openAccess?: boolean | null;
  subjectAreas?: string[];
  homepage?: string | null;
  message?: string;
};

type ElsevierEntry = {
  "dc:title"?: string;
  "dc:publisher"?: string;
  "source-id"?: string;
  coverageStartYear?: string;
  coverageEndYear?: string;
  openaccess?: string | null;
  "subject-area"?: { $: string }[];
  SJRList?: { SJR?: { "@year": string; $: string }[] };
  citeScoreYearInfoList?: { citeScoreCurrentMetric?: string };
  link?: { "@ref": string; "@href": string }[];
  error?: string;
};

/** Mengecek indeks Scopus lewat Elsevier Serial Title API. */
export function scopusByIssn(issn: string, opts: Opts = {}): Promise<ApiOutcome<ScopusInfo>> {
  return cachedCall<ScopusInfo>({
    service: "elsevier",
    cacheKey: `serial:${issn}`,
    ttlMs: TTL.scopus,
    force: opts.force,
    fetcher: async (apiKey) => {
      const { status, data, headers } = await httpJson<ElsevierResponse>(
        `https://api.elsevier.com/content/serial/title/issn/${issn}?view=STANDARD`,
        { headers: { "X-ELS-APIKey": apiKey ?? "" } },
      );
      const reported = reportedFromHeaders(headers);
      if (status === 404) return { ok: true, data: { indexed: false, message: "Tidak ditemukan di Scopus" }, reported };
      if (status === 401 || status === 403) return { ok: false, status, error: "API key Elsevier ditolak", reported };
      if (status !== 200) return { ok: false, status, error: `HTTP ${status}`, reported };
      return { ok: true, data: parseScopus(data), reported };
    },
  });
}

type ElsevierResponse = { "serial-metadata-response"?: { entry?: ElsevierEntry[] } };

function parseScopus(data: ElsevierResponse | null): ScopusInfo {
  const entry = data?.["serial-metadata-response"]?.entry?.[0];
  if (!entry || entry.error) return { indexed: false, message: entry?.error ?? "Tidak ditemukan di Scopus" };
  const sjrList = entry.SJRList?.SJR ?? [];
  const latest = sjrList.sort((a, b) => Number(b["@year"]) - Number(a["@year"]))[0];
  const endYear = Number(entry.coverageEndYear ?? 0);
  const currentYear = new Date().getFullYear();
  return {
    indexed: !endYear || endYear >= currentYear - 2,
    title: entry["dc:title"],
    publisher: entry["dc:publisher"] ?? null,
    coverage: entry.coverageStartYear ? `${entry.coverageStartYear}-${entry.coverageEndYear ?? "sekarang"}` : null,
    sourceId: entry["source-id"] ?? null,
    sjr: latest ? Number(latest.$) : null,
    sjrYear: latest ? Number(latest["@year"]) : null,
    citeScore: entry.citeScoreYearInfoList?.citeScoreCurrentMetric ? Number(entry.citeScoreYearInfoList.citeScoreCurrentMetric) : null,
    openAccess: entry.openaccess === "1" ? true : entry.openaccess === "0" ? false : null,
    subjectAreas: (entry["subject-area"] ?? []).map((s) => s.$),
    homepage: entry.link?.find((l) => l["@ref"] === "homepage")?.["@href"] ?? null,
    message: endYear && endYear < currentYear - 2 ? `Cakupan Scopus berakhir ${endYear}` : undefined,
  };
}

export type DoajInfo = { inDoaj: boolean; apcRequired: boolean | null; apcAmount: number | null; apcCurrency: string | null; title?: string };

/** Status open access dan APC dari DOAJ. */
export function doajByIssn(issn: string, opts: Opts = {}): Promise<ApiOutcome<DoajInfo>> {
  type Doaj = {
    results?: {
      bibjson?: { title?: string; apc?: { has_apc?: boolean; max?: { price: number; currency: string }[] } };
    }[];
  };
  return cachedCall<DoajInfo>({
    service: "doaj",
    cacheKey: `issn:${issn}`,
    ttlMs: TTL.journal,
    force: opts.force,
    fetcher: async () => {
      const { status, data } = await httpJson<Doaj>(`https://doaj.org/api/search/journals/issn:${issn}`);
      if (status !== 200 || !data) return { ok: false, status, error: `HTTP ${status}` };
      const bib = data.results?.[0]?.bibjson;
      if (!bib) return { ok: true, data: { inDoaj: false, apcRequired: null, apcAmount: null, apcCurrency: null } };
      const max = bib.apc?.max?.[0];
      return {
        ok: true,
        data: {
          inDoaj: true,
          title: bib.title,
          apcRequired: bib.apc?.has_apc ?? null,
          apcAmount: max?.price ?? null,
          apcCurrency: max?.currency ?? null,
        },
      };
    },
  });
}

function crossrefUrl(path: string): string {
  const mail = contactEmail();
  return `https://api.crossref.org/${path}${mail ? `?mailto=${encodeURIComponent(mail)}` : ""}`;
}

/** Metadata dasar jurnal dari Crossref (cadangan bila OpenAlex tidak menemukan). */
export function crossrefByIssn(issn: string, opts: Opts = {}): Promise<ApiOutcome<{ title: string; publisher: string | null } | null>> {
  return cachedCall<{ title: string; publisher: string | null } | null>({
    service: "crossref",
    cacheKey: `journal:${issn}`,
    ttlMs: TTL.journal,
    force: opts.force,
    fetcher: async () => {
      const { status, data } = await httpJson<{ message?: { title?: string; publisher?: string } }>(crossrefUrl(`journals/${issn}`));
      if (status === 404) return { ok: true, data: null };
      if (status !== 200) return { ok: false, status, error: `HTTP ${status}` };
      const m = data?.message;
      return { ok: true, data: m?.title ? { title: m.title, publisher: m.publisher ?? null } : null };
    },
  });
}

export type CitationInfo = { count: number; source: "openalex" | "crossref" };

/** Jumlah sitasi sebuah DOI: OpenAlex (gratis untuk satu record), Crossref sebagai cadangan. */
export function citationCount(doi: string, opts: Opts = {}): Promise<ApiOutcome<CitationInfo>> {
  return withFallback<CitationInfo>([
    () =>
      cachedCall<CitationInfo>({
        service: "openalex",
        cacheKey: `cited:${doi}`,
        ttlMs: TTL.citation,
        cost: OPENALEX_COST.singleton,
        force: opts.force,
        fetcher: async () => {
          const { status, data } = await httpJson<{ cited_by_count?: number }>(
            `https://api.openalex.org/works/doi:${encodeURIComponent(doi)}?${openAlexParams({ select: "cited_by_count" })}`,
          );
          if (status !== 200 || typeof data?.cited_by_count !== "number") return { ok: false, status, error: `HTTP ${status}` };
          return { ok: true, data: { count: data.cited_by_count, source: "openalex" } };
        },
      }),
    () =>
      cachedCall<CitationInfo>({
        service: "crossref",
        cacheKey: `cited:${doi}`,
        ttlMs: TTL.citation,
        force: opts.force,
        fetcher: async () => {
          const { status, data } = await httpJson<{ message?: { "is-referenced-by-count"?: number } }>(
            crossrefUrl(`works/${encodeURIComponent(doi)}`),
          );
          const n = data?.message?.["is-referenced-by-count"];
          if (status !== 200 || typeof n !== "number") return { ok: false, status, error: `HTTP ${status}` };
          return { ok: true, data: { count: n, source: "crossref" } };
        },
      }),
  ]);
}

export type DoiWork = {
  title: string | null;
  journal: string | null;
  issn: string | null;
  publisher: string | null;
  authors: string[];
  year: number | null;
};

/** Metadata artikel dari DOI (judul, jurnal, ISSN, penulis) untuk mengisi otomatis. */
export function workByDoi(doi: string, opts: Opts = {}): Promise<ApiOutcome<DoiWork | null>> {
  type Cr = {
    message?: {
      title?: string[];
      "container-title"?: string[];
      ISSN?: string[];
      publisher?: string;
      author?: { given?: string; family?: string }[];
      issued?: { "date-parts"?: number[][] };
    };
  };
  return cachedCall<DoiWork | null>({
    service: "crossref",
    cacheKey: `work:${doi}`,
    ttlMs: TTL.doi,
    force: opts.force,
    fetcher: async () => {
      const { status, data } = await httpJson<Cr>(crossrefUrl(`works/${encodeURIComponent(doi)}`));
      if (status === 404) return { ok: true, data: null };
      if (status !== 200) return { ok: false, status, error: `HTTP ${status}` };
      const m = data?.message;
      if (!m) return { ok: true, data: null };
      return {
        ok: true,
        data: {
          title: m.title?.[0] ?? null,
          journal: m["container-title"]?.[0] ?? null,
          issn: normalizeIssn(m.ISSN?.[0]),
          publisher: m.publisher ?? null,
          authors: (m.author ?? []).map((a) => [a.given, a.family].filter(Boolean).join(" ")).filter(Boolean),
          year: m.issued?.["date-parts"]?.[0]?.[0] ?? null,
        },
      };
    },
  });
}
