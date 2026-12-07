import { PAPER_STATUSES, type PaperStatus } from "./constants";

/** Penulis paper disimpan sebagai array JSON. */
export type Author = { name: string; corresponding?: boolean };

/**
 * Teks penulis (satu per baris atau dipisah titik koma) menjadi array.
 * Tanda * di akhir nama menandai corresponding author.
 */
export function parseAuthors(text: string): Author[] {
  return text
    .split(/[\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((raw) => {
      const corresponding = /\*$/.test(raw);
      return { name: raw.replace(/\*+$/, "").trim(), ...(corresponding ? { corresponding: true } : {}) };
    })
    .filter((a) => a.name.length > 0)
    .slice(0, 50);
}

export function authorsToText(value: unknown): string {
  return toAuthors(value)
    .map((a) => `${a.name}${a.corresponding ? "*" : ""}`)
    .join("\n");
}

export function toAuthors(value: unknown): Author[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => (typeof v === "string" ? { name: v } : v && typeof v === "object" && "name" in v ? (v as Author) : null))
    .filter((v): v is Author => Boolean(v && typeof v.name === "string" && v.name.trim()));
}

/** Ringkasan penulis untuk kartu: "A, B, dkk." */
export function shortAuthors(value: unknown, max = 2): string {
  const list = toAuthors(value);
  if (!list.length) return "";
  const names = list.slice(0, max).map((a) => a.name);
  return list.length > max ? `${names.join(", ")}, dkk.` : names.join(", ");
}

export type ScopusVerdict = "indexed" | "not_indexed" | "unknown";

/** Status Scopus sebuah paper atau jurnal dari nilai boolean yang bisa kosong. */
export function scopusVerdict(indexed: boolean | null | undefined): ScopusVerdict {
  if (indexed === true) return "indexed";
  if (indexed === false) return "not_indexed";
  return "unknown";
}

export type NonScopusPolicy = "warn" | "block";

/**
 * Menentukan apakah penyimpanan paper boleh dilanjutkan.
 * - indexed / unknown: selalu boleh
 * - not_indexed + warn: boleh bila pengguna sudah mengonfirmasi
 * - not_indexed + block: ditolak
 */
export function nonScopusGate(
  indexed: boolean | null | undefined,
  policy: NonScopusPolicy,
  confirmed: boolean,
): { allowed: true } | { allowed: false; reason: "needs_confirmation" | "blocked" } {
  if (scopusVerdict(indexed) !== "not_indexed") return { allowed: true };
  if (policy === "block") return { allowed: false, reason: "blocked" };
  return confirmed ? { allowed: true } : { allowed: false, reason: "needs_confirmation" };
}

export type PaperLike = {
  id: string;
  title: string;
  status: string;
  journal_name: string | null;
  quartile: string | null;
  scopus_indexed: boolean | null;
  open_access: boolean | null;
  field: string | null;
  target_date: string | null;
  authors: unknown;
  doi: string | null;
};

export type PaperFilters = {
  q?: string;
  status?: string; // "all" | status | "active" | "done"
  quartile?: string; // "all" | Q1..Q4 | "none"
  scopus?: string; // "all" | indexed | not_indexed | unknown
  oa?: string; // "all" | "yes" | "no"
};

const DONE: string[] = ["accepted", "rejected", "published"];

export function filterPapers<T extends PaperLike>(papers: T[], f: PaperFilters): T[] {
  const q = f.q?.trim().toLowerCase() ?? "";
  return papers.filter((p) => {
    if (q) {
      const hay = [p.title, p.journal_name, p.field, p.doi, shortAuthors(p.authors, 50)].filter(Boolean).join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (f.status && f.status !== "all") {
      if (f.status === "active" && DONE.includes(p.status)) return false;
      if (f.status === "done" && !DONE.includes(p.status)) return false;
      if (f.status !== "active" && f.status !== "done" && p.status !== f.status) return false;
    }
    if (f.quartile && f.quartile !== "all") {
      if (f.quartile === "none" ? p.quartile : p.quartile !== f.quartile) return false;
    }
    if (f.scopus && f.scopus !== "all" && scopusVerdict(p.scopus_indexed) !== f.scopus) return false;
    if (f.oa === "yes" && p.open_access !== true) return false;
    if (f.oa === "no" && p.open_access !== false) return false;
    return true;
  });
}

export type SortKey = "title" | "status" | "target_date" | "quartile" | "journal_name";

export function sortPapers<T extends PaperLike>(papers: T[], key: SortKey, dir: "asc" | "desc"): T[] {
  const factor = dir === "asc" ? 1 : -1;
  const order = (p: T): string | number => {
    switch (key) {
      case "status":
        return PAPER_STATUSES.indexOf(p.status as PaperStatus);
      case "quartile":
        return p.quartile ?? "Q9";
      case "target_date":
        return p.target_date ?? "9999-12-31";
      default:
        return (p[key] ?? "").toString().toLowerCase();
    }
  };
  return [...papers].sort((a, b) => {
    const x = order(a);
    const y = order(b);
    return (x < y ? -1 : x > y ? 1 : 0) * factor;
  });
}

/** Ringkasan jumlah paper untuk kartu statistik. */
export function paperStats(papers: { status: string; scopus_indexed: boolean | null; quartile: string | null }[]) {
  const byStatus = Object.fromEntries(PAPER_STATUSES.map((s) => [s, 0])) as Record<PaperStatus, number>;
  for (const p of papers) if (p.status in byStatus) byStatus[p.status as PaperStatus]++;
  const inProgress = papers.length - byStatus.accepted - byStatus.rejected - byStatus.published;
  const decided = byStatus.accepted + byStatus.published + byStatus.rejected;
  return {
    total: papers.length,
    inProgress,
    underReview: byStatus.submitted + byStatus.under_review + byStatus.revision,
    published: byStatus.published,
    acceptanceRate: decided ? (byStatus.accepted + byStatus.published) / decided : null,
    nonScopus: papers.filter((p) => p.scopus_indexed === false).length,
    q1q2: papers.filter((p) => p.quartile === "Q1" || p.quartile === "Q2").length,
    byStatus,
  };
}

/** Nama file aman untuk Storage: <uid>/<paperId>/<timestamp>-<nama>. */
export function manuscriptPath(userId: string, paperId: string, fileName: string, now = Date.now()): string {
  const dot = fileName.lastIndexOf(".");
  const base = (dot > 0 ? fileName.slice(0, dot) : fileName)
    .normalize("NFKD")
    .replace(/[^\w\- ]+/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80);
  const ext = dot > 0 ? fileName.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) : "";
  return `${userId}/${paperId}/${now}-${base || "naskah"}${ext ? `.${ext}` : ""}`;
}

export const MANUSCRIPT_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/x-tex",
  "text/x-tex",
  "application/zip",
  "application/x-zip-compressed",
];
export const MANUSCRIPT_MAX_BYTES = 50 * 1024 * 1024;
