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

/** Baris CSV SCImago (SJR) menjadi record jurnal. Tahun SJR diberikan pemakai. */
export function mapSjrRow(row: Record<string, string>, year: number | null): JournalRecord | null {
  const title = pick(row, /^title$/i);
  const issns = extractIssns(pick(row, /^issn$/i));
  if (!title || !issns.length) return null;
  const q = pick(row, /best quartile/i).toUpperCase();
  return {
    title,
    issn: issns[0],
    eissn: issns[1] ?? null,
    publisher: pick(row, /^publisher$/i) || null,
    sjr_quartile: (["Q1", "Q2", "Q3", "Q4"] as const).find((x) => x === q) ?? null,
    sjr_score: num(pick(row, /^sjr$/i)),
    sjr_year: year,
    h_index: num(pick(row, /^h index$/i)),
    categories: pick(row, /^categories$/i) || null,
    data_source: "csv_sjr",
  };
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
