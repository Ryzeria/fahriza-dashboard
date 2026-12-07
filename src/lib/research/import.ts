import { extractIssns } from "./issn";

export type JournalRecord = {
  title: string;
  issn: string | null;
  eissn: string | null;
  publisher: string | null;
  scopus_indexed?: boolean | null;
  scopus_source_id?: string | null;
  scopus_status?: "active" | "inactive" | "discontinued" | null;
  scopus_coverage?: string | null;
  sjr_quartile?: "Q1" | "Q2" | "Q3" | "Q4" | null;
  sjr_score?: number | null;
  sjr_year?: number | null;
  h_index?: number | null;
  open_access?: boolean | null;
  categories?: string | null;
  sjr_source_id?: string | null;
  sjr_rank?: number | null;
  source_type?: string | null;
  country?: string | null;
  region?: string | null;
  sjr_coverage?: string | null;
  areas?: string | null;
  oa_diamond?: boolean | null;
  data_source: "csv_sjr" | "csv_scopus";
};

function pick(row: Record<string, string>, ...patterns: RegExp[]): string {
  for (const p of patterns) {
    const key = Object.keys(row).find((k) => p.test(k));
    if (key && row[key]) return row[key];
  }
  return "";
}

function num(v: string): number | null {
  if (!v) return null;
  const n = Number(v.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export type ImportKind = "sjr" | "scopus" | "unknown";

/** Mengenali jenis file dari header-nya. */
export function detectImportKind(headers: string[]): ImportKind {
  const h = headers.map((x) => x.toLowerCase());
  if (h.some((x) => x.includes("sjr best quartile")) || (h.includes("sourceid") && h.includes("sjr"))) return "sjr";
  if (h.some((x) => x.includes("sourcerecord id")) || h.some((x) => x.includes("print-issn"))) return "scopus";
  return "unknown";
}

/** Tahun data SJR dari header "Total Docs. (2025)". */
export function detectSjrYear(headers: string[]): number | null {
  for (const h of headers) {
    const m = /total docs\.?\s*\((\d{4})\)/i.exec(h);
    if (m) return Number(m[1]);
  }
  return null;
}

/** Tahun terakhir dari kolom Coverage SJR, misalnya "1999-2003, 2005-2026" menjadi 2026. */
export function coverageEndYear(coverage: string): number | null {
  const years = (coverage.match(/\d{4}/g) ?? []).map(Number);
  return years.length ? Math.max(...years) : null;
}

function yesNo(v: string): boolean | null {
  if (/^(yes|ya|true)$/i.test(v)) return true;
  if (/^(no|tidak|false)$/i.test(v)) return false;
  return null;
}

/**
 * Baris CSV SCImago (SJR) menjadi record jurnal. Semua kunci selalu diisi
 * (null bila kosong) agar upsert per batch memperbarui kolom yang sama.
 * Jurnal yang tercantum di SJR berasal dari Scopus; bila cakupannya masih
 * sampai tahun data, jurnal dianggap terindeks Scopus.
 */
export function mapSjrRow(row: Record<string, string>, year: number | null): JournalRecord | null {
  const title = pick(row, /^title$/i);
  const issns = extractIssns(pick(row, /^issn$/i));
  if (!title || !issns.length) return null;
  const q = pick(row, /best quartile/i).toUpperCase();
  const coverage = pick(row, /^coverage$/i);
  const end = coverageEndYear(coverage);
  return {
    title,
    issn: issns[0],
    eissn: issns[1] ?? null,
    publisher: pick(row, /^publisher$/i) || null,
    scopus_indexed: year && end != null && end >= year ? true : null,
    sjr_quartile: (["Q1", "Q2", "Q3", "Q4"] as const).find((x) => x === q) ?? null,
    sjr_score: num(pick(row, /^sjr$/i)),
    sjr_year: year,
    h_index: num(pick(row, /^h index$/i)),
    open_access: yesNo(pick(row, /^open access$/i)),
    oa_diamond: yesNo(pick(row, /^open access diamond$/i)),
    categories: pick(row, /^categories$/i) || null,
    areas: pick(row, /^areas$/i) || null,
    sjr_source_id: pick(row, /^sourceid$/i) || null,
    sjr_rank: num(pick(row, /^rank$/i)),
    source_type: pick(row, /^type$/i) || null,
    country: pick(row, /^country$/i) || null,
    region: pick(row, /^region$/i) || null,
    sjr_coverage: coverage || null,
    data_source: "csv_sjr",
  };
}

/** Quartile per kategori dari kolom Categories, misalnya "Oncology (Q1); Hematology (Q2)". */
export function parseCategories(raw: string | null | undefined): { name: string; quartile: string | null }[] {
  if (!raw) return [];
  return raw
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = /^(.*?)\s*\((Q[1-4])\)\s*$/.exec(s);
      return m ? { name: m[1], quartile: m[2] } : { name: s, quartile: null };
    });
}

/** Menggabungkan record dengan ISSN utama yang sama (baris ganda di file SJR). */
export function dedupeByIssn(records: JournalRecord[]): JournalRecord[] {
  const map = new Map<string, JournalRecord>();
  for (const r of records) {
    if (!r.issn) continue;
    const prev = map.get(r.issn);
    if (!prev || (r.sjr_score ?? 0) > (prev.sjr_score ?? 0)) map.set(r.issn, r);
  }
  return [...map.values()];
}

/** Baris Scopus Source List menjadi record jurnal. */
export function mapScopusRow(row: Record<string, string>): JournalRecord | null {
  const title = pick(row, /^source title/i, /^title$/i);
  const print = extractIssns(pick(row, /^print-?issn/i))[0] ?? null;
  const online = extractIssns(pick(row, /^e-?issn/i))[0] ?? null;
  if (!title || (!print && !online)) return null;
  const activeRaw = pick(row, /active or inactive/i).toLowerCase();
  const discontinued = pick(row, /discontinued/i);
  const status = discontinued ? "discontinued" : activeRaw.startsWith("inactive") ? "inactive" : "active";
  const oa = pick(row, /open access/i);
  return {
    title,
    issn: print ?? online,
    eissn: print ? online : null,
    publisher: pick(row, /publisher/i) || null,
    scopus_indexed: status === "active",
    scopus_source_id: pick(row, /sourcerecord id/i) || null,
    scopus_status: status,
    scopus_coverage: pick(row, /^coverage/i) || null,
    open_access: oa ? !/^no/i.test(oa) && oa !== "" : null,
    data_source: "csv_scopus",
  };
}
