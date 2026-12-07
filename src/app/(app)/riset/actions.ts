"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { emptyToNull, fail, zodMessage, type ActionResult } from "@/lib/actions";
import { createClient, requireUser } from "@/lib/supabase/server";
import type { Insert, Row } from "@/lib/supabase/types";
import { PAPER_STATUSES } from "@/lib/research/constants";
import { isValidIssn, looksLikeIssn, normalizeDoi, normalizeIssn } from "@/lib/research/issn";
import { nonScopusGate, parseAuthors, type NonScopusPolicy } from "@/lib/research/papers";
import {
  citationCount,
  crossrefByIssn,
  doajByIssn,
  scopusByIssn,
  searchOpenAlex,
  workByDoi,
  type DoiWork,
  type JournalCandidate,
} from "@/lib/research/sources";

type Journal = Row<"journals">;

const uuid = z.uuid("ID tidak valid");
const optionalUuid = z.preprocess(emptyToNull, z.uuid().nullable());
const optionalDate = z.preprocess(emptyToNull, z.iso.date("Tanggal tidak valid").nullable());
const optionalText = (max: number) => z.preprocess(emptyToNull, z.string().trim().max(max).nullable());
const optionalBool = z.preprocess((v) => (v === "" || v === undefined || v === "unknown" ? null : v), z.boolean().nullable());
const optionalMoney = z.preprocess(
  (v) => (v === "" || v === undefined || v === null ? null : Number(v)),
  z.number().min(0, "Nominal tidak boleh negatif").max(1e9).nullable(),
);

function refresh() {
  revalidatePath("/riset");
  revalidatePath("/target");
  revalidatePath("/");
}

async function policy(): Promise<NonScopusPolicy> {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("non_scopus_policy").maybeSingle();
  return data?.non_scopus_policy === "block" ? "block" : "warn";
}

// ---------------------------------------------------------------------------
// Paper
// ---------------------------------------------------------------------------
const paperSchema = z.object({
  title: z.string().trim().min(1, "Judul wajib diisi").max(500),
  field: optionalText(200),
  authors_text: z.string().max(5000).default(""),
  status: z.enum(PAPER_STATUSES),
  journal_id: optionalUuid,
  journal_name: optionalText(300),
  publisher: optionalText(300),
  issn: z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? normalizeIssn(v) ?? "invalid" : null),
    z.string().regex(/^\d{4}-\d{3}[\dX]$/, "ISSN tidak valid").nullable(),
  ),
  quartile: z.preprocess(emptyToNull, z.enum(["Q1", "Q2", "Q3", "Q4"]).nullable()),
  scopus_indexed: optionalBool,
  open_access: optionalBool,
  apc_required: optionalBool,
  apc_amount: optionalMoney,
  apc_currency: optionalText(8),
  start_date: optionalDate,
  target_date: optionalDate,
  submitted_at: optionalDate,
  decision_at: optionalDate,
  published_at: optionalDate,
  doi: z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? normalizeDoi(v) ?? "invalid" : null),
    z.string().regex(/^10\.\d{4,9}\/\S+$/, "DOI tidak valid").nullable(),
  ),
  goal_id: optionalUuid,
  notes: optionalText(20000),
});

export type PaperInput = z.input<typeof paperSchema>;

export async function savePaper(
  id: string | null,
  input: PaperInput,
  options: { confirmNonScopus?: boolean } = {},
): Promise<ActionResult<{ id: string }> & { needsConfirmation?: boolean }> {
  await requireUser();
  const parsed = paperSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const { authors_text, ...rest } = parsed.data;
  if (rest.start_date && rest.target_date && rest.target_date < rest.start_date) {
    return fail("Target selesai tidak boleh sebelum tanggal mulai");
  }
  if (rest.issn && !isValidIssn(rest.issn)) return fail("Digit pemeriksa ISSN tidak cocok, periksa kembali ISSN-nya");

  const gate = nonScopusGate(rest.scopus_indexed, await policy(), Boolean(options.confirmNonScopus));
  if (!gate.allowed) {
    if (gate.reason === "blocked") {
      return fail("Jurnal ini tidak terindeks Scopus dan kebijakan riset menolak jurnal non-Scopus.");
    }
    return { ok: false, error: "Jurnal tidak terindeks Scopus", needsConfirmation: true };
  }

  const row = { ...rest, authors: parseAuthors(authors_text) };
  const supabase = await createClient();
  if (id) {
    if (!uuid.safeParse(id).success) return fail("ID tidak valid");
    const { error } = await supabase.from("papers").update(row).eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true, data: { id } };
  }
  const { data: last } = await supabase
    .from("papers")
    .select("sort_order")
    .eq("status", row.status)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await supabase
    .from("papers")
    .insert({ ...row, sort_order: (last?.sort_order ?? 0) + 1000 })
    .select("id")
    .single();
  if (error) return fail(error.message);
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function movePaper(id: string, status: string, sortOrder: number): Promise<ActionResult> {
  await requireUser();
  const parsed = z
    .object({ id: uuid, status: z.enum(PAPER_STATUSES), sortOrder: z.number().finite() })
    .safeParse({ id, status, sortOrder });
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const patch: { status: string; sort_order: number; submitted_at?: string; published_at?: string } = {
    status: parsed.data.status,
    sort_order: parsed.data.sortOrder,
  };
  const { data: current } = await supabase.from("papers").select("submitted_at, published_at").eq("id", id).maybeSingle();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  if (parsed.data.status === "submitted" && !current?.submitted_at) patch.submitted_at = today;
  if (parsed.data.status === "published" && !current?.published_at) patch.published_at = today;
  const { error } = await supabase.from("papers").update(patch).eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

/** Menghapus semua file di folder Storage <uid>/<paperId>/. */
async function removePaperFiles(userId: string, paperId: string) {
  const supabase = await createClient();
  const folder = `${userId}/${paperId}`;
  const { data } = await supabase.storage.from("manuscripts").list(folder, { limit: 1000 });
  const paths = (data ?? []).map((f) => `${folder}/${f.name}`);
  if (paths.length) await supabase.storage.from("manuscripts").remove(paths);
}

export async function deletePaper(id: string): Promise<ActionResult> {
  const user = await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("papers").delete().eq("id", id);
  if (error) return fail(error.message);
  await removePaperFiles(user.id, id);
  refresh();
  return { ok: true };
}

/** Menyimpan path naskah yang sudah diunggah dari browser; file lama ikut dihapus. */
export async function setManuscript(paperId: string, path: string | null): Promise<ActionResult> {
  const user = await requireUser();
  if (!uuid.safeParse(paperId).success) return fail("ID tidak valid");
  if (path && !path.startsWith(`${user.id}/${paperId}/`)) return fail("Lokasi file tidak valid");
  const supabase = await createClient();
  const { data: paper, error: readError } = await supabase
    .from("papers")
    .select("manuscript_path")
    .eq("id", paperId)
    .single();
  if (readError) return fail(readError.message);
  const { error } = await supabase.from("papers").update({ manuscript_path: path }).eq("id", paperId);
  if (error) return fail(error.message);
  if (paper.manuscript_path && paper.manuscript_path !== path) {
    await supabase.storage.from("manuscripts").remove([paper.manuscript_path]);
  }
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Revisi dan catatan reviewer
// ---------------------------------------------------------------------------
const revisionSchema = z.object({
  round: z.coerce.number().int().min(1).max(20),
  decision: z.preprocess(emptyToNull, z.enum(["minor", "major", "reject_resubmit", "accept", "reject"]).nullable()),
  received_at: optionalDate,
  due_at: optionalDate,
  submitted_at: optionalDate,
  reviewer_comments: optionalText(50000),
  response_notes: optionalText(50000),
});

export type RevisionInput = z.input<typeof revisionSchema>;

export async function saveRevision(
  paperId: string,
  id: string | null,
  input: RevisionInput,
): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  if (!uuid.safeParse(paperId).success) return fail("ID tidak valid");
  const parsed = revisionSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("paper_revisions").update(parsed.data).eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true, data: { id } };
  }
  const { data, error } = await supabase
    .from("paper_revisions")
    .insert({ ...parsed.data, paper_id: paperId })
    .select("id")
    .single();
  if (error) return fail(error.message);
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function deleteRevision(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("paper_revisions").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Jurnal
// ---------------------------------------------------------------------------
export type LookupNotice = { source: string; message: string; tone: "info" | "warning" };

export type JournalLookup = {
  journal: Journal | null;
  notices: LookupNotice[];
  /** True bila semua data diambil dari database lokal tanpa memanggil API. */
  fromLocal: boolean;
};

const RECHECK_MS = 30 * 24 * 3600_000;

/**
 * Mengisi data jurnal dari ISSN. Urutan: database lokal (hasil impor CSV atau cek sebelumnya),
 * lalu Elsevier Serial Title, OpenAlex, dan DOAJ. Crossref hanya dipakai bila OpenAlex kosong.
 */
export async function lookupJournal(rawIssn: string, force = false): Promise<ActionResult<JournalLookup>> {
  await requireUser();
  const issn = normalizeIssn(rawIssn);
  if (!issn || !isValidIssn(issn)) return fail("ISSN tidak valid (format 1234-567X)");
  const supabase = await createClient();
  const { data: local } = await supabase
    .from("journals")
    .select("*")
    .or(`issn.eq.${issn},eissn.eq.${issn}`)
    .limit(1)
    .maybeSingle();

  const fresh =
    local?.last_checked_at && Date.now() - new Date(local.last_checked_at).getTime() < RECHECK_MS && local.scopus_indexed !== null;
  if (local && fresh && !force) return { ok: true, data: { journal: local, notices: [], fromLocal: true } };

  const notices: LookupNotice[] = [];
  const [scopus, openalex, doaj] = await Promise.all([
    scopusByIssn(issn, { force }),
    searchOpenAlex("", issn, { force }),
    doajByIssn(issn, { force }),
  ]);
  for (const [name, out] of [
    ["Scopus", scopus],
    ["OpenAlex", openalex],
    ["DOAJ", doaj],
  ] as const) {
    if (!out.ok) notices.push({ source: name, message: out.error, tone: "warning" });
    else if (out.notice) notices.push({ source: name, message: out.notice, tone: "info" });
  }

  const sc = scopus.ok ? scopus.data : null;
  const oa: JournalCandidate | null = openalex.ok ? (openalex.data[0] ?? null) : null;
  const dj = doaj.ok ? doaj.data : null;
  let crossTitle: { title: string; publisher: string | null } | null = null;
  if (!oa && !sc?.title && !local) {
    const cr = await crossrefByIssn(issn, { force });
    if (cr.ok) crossTitle = cr.data;
    else notices.push({ source: "Crossref", message: cr.error, tone: "warning" });
  }

  const title = local?.title ?? sc?.title ?? oa?.title ?? dj?.title ?? crossTitle?.title;
  if (!title) {
    return { ok: true, data: { journal: null, notices: [...notices, { source: "Semua sumber", message: "Jurnal dengan ISSN ini tidak ditemukan.", tone: "warning" }], fromLocal: false } };
  }

  const otherIssn = oa?.issns.find((x) => x !== issn) ?? null;
  const patch: Insert<"journals"> = {
    title,
    issn: local?.issn ?? issn,
    eissn: local?.eissn ?? otherIssn,
    publisher: local?.publisher ?? sc?.publisher ?? oa?.publisher ?? crossTitle?.publisher ?? null,
    scopus_indexed: sc && sc.indexed !== null ? sc.indexed : (local?.scopus_indexed ?? null),
    scopus_source_id: sc?.sourceId ?? local?.scopus_source_id ?? null,
    scopus_coverage: sc?.coverage ?? local?.scopus_coverage ?? null,
    sjr_score: sc?.sjr ?? local?.sjr_score ?? null,
    sjr_year: sc?.sjrYear ?? local?.sjr_year ?? null,
    citescore: sc?.citeScore ?? local?.citescore ?? null,
    open_access: dj?.inDoaj ? true : (sc?.openAccess ?? oa?.openAccess ?? local?.open_access ?? null),
    in_doaj: dj ? dj.inDoaj : (oa?.inDoaj ?? local?.in_doaj ?? null),
    apc_required: dj?.apcRequired ?? local?.apc_required ?? (oa?.apcUsd != null ? oa.apcUsd > 0 : null),
    apc_amount: dj?.apcAmount ?? local?.apc_amount ?? oa?.apcUsd ?? null,
    apc_currency: dj?.apcCurrency ?? local?.apc_currency ?? (oa?.apcUsd != null ? "USD" : null),
    subject_areas: sc?.subjectAreas?.length ? sc.subjectAreas : (local?.subject_areas ?? null),
    homepage: sc?.homepage ?? oa?.homepage ?? local?.homepage ?? null,
    h_index: local?.h_index ?? oa?.hIndex ?? null,
    data_source: local?.data_source ?? "api",
    last_checked_at: sc && sc.indexed !== null ? new Date().toISOString() : (local?.last_checked_at ?? null),
  };
  if (sc?.message) notices.push({ source: "Scopus", message: sc.message, tone: sc.indexed ? "info" : "warning" });

  const query = local
    ? supabase.from("journals").update(patch).eq("id", local.id).select("*").single()
    : supabase.from("journals").upsert(patch, { onConflict: "user_id,issn" }).select("*").single();
  const { data: saved, error } = await query;
  if (error) return fail(error.message);
  revalidatePath("/riset");
  return { ok: true, data: { journal: saved, notices, fromLocal: false } };
}

/** Pencarian jurnal di database lokal (tanpa kuota API). */
export async function searchLocalJournals(query: string, limit = 20): Promise<ActionResult<Journal[]>> {
  await requireUser();
  const q = query.trim();
  if (q.length < 2) return { ok: true, data: [] };
  const supabase = await createClient();
  let req = supabase.from("journals").select("*");
  if (looksLikeIssn(q)) {
    const issn = normalizeIssn(q) ?? q;
    req = req.or(`issn.eq.${issn},eissn.eq.${issn}`);
  } else {
    req = req.ilike("title", `%${q.replace(/[%_,()]/g, " ")}%`);
  }
  const { data, error } = await req.order("sjr_score", { ascending: false, nullsFirst: false }).limit(Math.min(limit, 50));
  if (error) return fail(error.message);
  return { ok: true, data: data ?? [] };
}

/** Pencarian online lewat OpenAlex, hanya saat tombol ditekan. */
export async function searchJournalsOnline(
  query: string,
): Promise<ActionResult<{ results: JournalCandidate[]; notice?: string }>> {
  await requireUser();
  const q = query.trim();
  if (q.length < 3) return fail("Ketik minimal 3 huruf");
  const issn = looksLikeIssn(q) ? normalizeIssn(q) : null;
  const out = await searchOpenAlex(q, issn);
  if (!out.ok) return fail(out.error);
  return { ok: true, data: { results: out.data, notice: out.notice } };
}

const journalSchema = z.object({
  title: z.string().trim().min(1, "Nama jurnal wajib diisi").max(300),
  issn: z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? normalizeIssn(v) ?? "invalid" : null),
    z.string().regex(/^\d{4}-\d{3}[\dX]$/, "ISSN tidak valid").nullable(),
  ),
  eissn: z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? normalizeIssn(v) ?? "invalid" : null),
    z.string().regex(/^\d{4}-\d{3}[\dX]$/, "E-ISSN tidak valid").nullable(),
  ),
  publisher: optionalText(300),
  scopus_indexed: optionalBool,
  sjr_quartile: z.preprocess(emptyToNull, z.enum(["Q1", "Q2", "Q3", "Q4"]).nullable()),
  open_access: optionalBool,
  apc_required: optionalBool,
  apc_amount: optionalMoney,
  apc_currency: optionalText(8),
  homepage: z.preprocess(emptyToNull, z.url("URL tidak valid").nullable()),
});

export async function saveJournal(id: string | null, input: z.input<typeof journalSchema>): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  const parsed = journalSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("journals").update(parsed.data).eq("id", id);
    if (error) return fail(error.code === "23505" ? "ISSN sudah dipakai jurnal lain" : error.message);
    refresh();
    return { ok: true, data: { id } };
  }
  const { data, error } = await supabase
    .from("journals")
    .insert({ ...parsed.data, data_source: "manual" })
    .select("id")
    .single();
  if (error) return fail(error.code === "23505" ? "Jurnal dengan ISSN ini sudah ada" : error.message);
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function deleteJournal(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("journals").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

/** Menghapus semua jurnal hasil impor CSV tertentu (berguna sebelum mengimpor ulang). */
export async function clearImportedJournals(source: "csv_sjr" | "csv_scopus"): Promise<ActionResult<{ count: number }>> {
  await requireUser();
  const supabase = await createClient();
  const { count, error } = await supabase.from("journals").delete({ count: "exact" }).eq("data_source", source);
  if (error) return fail(error.message);
  refresh();
  return { ok: true, data: { count: count ?? 0 } };
}

export async function afterImport(): Promise<void> {
  await requireUser();
  revalidatePath("/riset");
}

export async function setNonScopusPolicy(value: NonScopusPolicy): Promise<ActionResult> {
  const user = await requireUser();
  if (value !== "warn" && value !== "block") return fail("Pilihan tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ non_scopus_policy: value }).eq("id", user.id);
  if (error) return fail(error.message);
  revalidatePath("/riset");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// DOI dan sitasi
// ---------------------------------------------------------------------------
export async function fetchDoi(raw: string): Promise<ActionResult<{ work: DoiWork; notice?: string }>> {
  await requireUser();
  const doi = normalizeDoi(raw);
  if (!doi) return fail("DOI tidak valid");
  const out = await workByDoi(doi);
  if (!out.ok) return fail(out.error);
  if (!out.data) return fail("DOI tidak ditemukan di Crossref");
  return { ok: true, data: { work: out.data, notice: out.notice } };
}

export async function refreshCitations(
  paperId: string,
  force = false,
): Promise<ActionResult<{ count: number; source: string; notice?: string }>> {
  await requireUser();
  if (!uuid.safeParse(paperId).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { data: paper, error } = await supabase.from("papers").select("doi").eq("id", paperId).single();
  if (error) return fail(error.message);
  if (!paper.doi) return fail("Isi DOI paper terlebih dahulu");
  const out = await citationCount(paper.doi, { force });
  if (!out.ok) return fail(out.error);
  const { error: upError } = await supabase
    .from("papers")
    .update({ citation_count: out.data.count, citations_checked_at: out.fetchedAt })
    .eq("id", paperId);
  if (upError) return fail(upError.message);
  refresh();
  return { ok: true, data: { count: out.data.count, source: out.data.source, notice: out.notice } };
}
