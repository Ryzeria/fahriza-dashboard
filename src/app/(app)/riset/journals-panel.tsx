"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Database, FileSpreadsheet, Loader2, Pencil, Plus, RefreshCw, Search, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/layout/empty-state";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { formatDateTime, formatNumber } from "@/lib/format";
import { parseCsv, rowsToObjects } from "@/lib/research/csv";
import { dedupeByIssn, detectImportKind, detectSjrYear, mapScopusRow, mapSjrRow, type JournalRecord } from "@/lib/research/import";
import type { NonScopusPolicy } from "@/lib/research/papers";
import {
  afterImport,
  clearImportedJournals,
  deleteJournal,
  lookupJournal,
  saveJournal,
  searchLocalJournals,
  setNonScopusPolicy,
} from "./actions";
import { QuartileBadge, ScopusBadge, YesNo, type Journal } from "./shared";

const BATCH = 500;
const SOURCE_LABEL: Record<string, string> = {
  manual: "Manual",
  api: "API",
  csv_sjr: "CSV SJR",
  csv_scopus: "CSV Scopus",
};

type TriState = "unknown" | "true" | "false";
const tri = (v: boolean | null | undefined): TriState => (v === true ? "true" : v === false ? "false" : "unknown");
const fromTri = (v: TriState): boolean | null => (v === "true" ? true : v === "false" ? false : null);

function JournalDialog({
  journal,
  open,
  onOpenChange,
  onSaved,
}: {
  journal: Journal | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSaved: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [form, setForm] = React.useState({
    title: journal?.title ?? "",
    issn: journal?.issn ?? "",
    eissn: journal?.eissn ?? "",
    publisher: journal?.publisher ?? "",
    scopus_indexed: tri(journal?.scopus_indexed),
    sjr_quartile: journal?.sjr_quartile ?? "none",
    open_access: tri(journal?.open_access),
    apc_required: tri(journal?.apc_required),
    apc_amount: journal?.apc_amount != null ? String(journal.apc_amount) : "",
    apc_currency: journal?.apc_currency ?? "",
    homepage: journal?.homepage ?? "",
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveJournal(journal?.id ?? null, {
        ...form,
        sjr_quartile: form.sjr_quartile === "none" ? null : form.sjr_quartile,
        scopus_indexed: fromTri(form.scopus_indexed),
        open_access: fromTri(form.open_access),
        apc_required: fromTri(form.apc_required),
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(journal ? "Jurnal diperbarui" : "Jurnal ditambahkan");
      onOpenChange(false);
      onSaved();
      router.refresh();
    });
  };

  const triSelect = (id: string, key: "scopus_indexed" | "open_access" | "apc_required") => (
    <Select value={form[key]} onValueChange={(v) => set(key, v as TriState)}>
      <SelectTrigger id={id}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="unknown">Belum diketahui</SelectItem>
        <SelectItem value="true">Ya</SelectItem>
        <SelectItem value="false">Tidak</SelectItem>
      </SelectContent>
    </Select>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{journal ? "Ubah jurnal" : "Jurnal baru"}</DialogTitle>
          <DialogDescription>Data jurnal dipakai untuk mengisi paper secara otomatis.</DialogDescription>
        </DialogHeader>
        <form id="journal-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="j-title">Nama jurnal</Label>
            <Input id="j-title" value={form.title} onChange={(e) => set("title", e.target.value)} required maxLength={300} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="j-issn">ISSN</Label>
            <Input id="j-issn" value={form.issn} onChange={(e) => set("issn", e.target.value)} className="font-mono" placeholder="1234-567X" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="j-eissn">E-ISSN</Label>
            <Input id="j-eissn" value={form.eissn} onChange={(e) => set("eissn", e.target.value)} className="font-mono" />
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="j-publisher">Penerbit</Label>
            <Input id="j-publisher" value={form.publisher} onChange={(e) => set("publisher", e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="j-scopus">Terindeks Scopus</Label>
            {triSelect("j-scopus", "scopus_indexed")}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="j-q">Quartile SJR</Label>
            <Select value={form.sjr_quartile} onValueChange={(v) => set("sjr_quartile", v)}>
              <SelectTrigger id="j-q">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Belum diketahui</SelectItem>
                {["Q1", "Q2", "Q3", "Q4"].map((q) => (
                  <SelectItem key={q} value={q}>
                    {q}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="j-oa">Open access</Label>
            {triSelect("j-oa", "open_access")}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="j-apc">Ada APC</Label>
            {triSelect("j-apc", "apc_required")}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="j-apc-amount">Nominal APC</Label>
            <Input id="j-apc-amount" type="number" min={0} step="0.01" value={form.apc_amount} onChange={(e) => set("apc_amount", e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="j-apc-cur">Mata uang</Label>
            <Input id="j-apc-cur" value={form.apc_currency} onChange={(e) => set("apc_currency", e.target.value.toUpperCase())} maxLength={8} />
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="j-home">Situs jurnal</Label>
            <Input id="j-home" type="url" value={form.homepage} onChange={(e) => set("homepage", e.target.value)} placeholder="https://" />
          </div>
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button type="submit" form="journal-form" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function JournalsPanel({
  counts,
  policy,
}: {
  counts: { total: number; sjr: number; scopus: number };
  policy: NonScopusPolicy;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<Journal[]>([]);
  const [searching, setSearching] = React.useState(false);
  const [dialog, setDialog] = React.useState<{ open: boolean; journal: Journal | null; key: number }>({ open: false, journal: null, key: 0 });
  const [sjrYear, setSjrYear] = React.useState(String(new Date().getFullYear() - 1));
  const [importing, setImporting] = React.useState<{ done: number; total: number; label: string } | null>(null);
  const [checking, setChecking] = React.useState<string | null>(null);

  const runSearch = React.useCallback(async (q: string) => {
    setSearching(true);
    const res = await searchLocalJournals(q, 50);
    setSearching(false);
    if (res.ok) setResults(res.data ?? []);
    else toast.error(res.error);
  }, []);

  React.useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const handle = window.setTimeout(() => void runSearch(q), 400);
    return () => window.clearTimeout(handle);
  }, [query, runSearch]);

  const importFile = async (file: File) => {
    const text = await file.text();
    const rows = parseCsv(text);
    const objects = rowsToObjects(rows);
    const kind = detectImportKind(rows[0] ?? []);
    if (kind === "unknown") {
      return void toast.error("Format tidak dikenali. Gunakan CSV dari SCImago (SJR) atau Scopus Source List.");
    }
    const year = detectSjrYear(rows[0] ?? []) ?? (Number(sjrYear) || null);
    const mapped = objects
      .map((o) => (kind === "sjr" ? mapSjrRow(o, year) : mapScopusRow(o)))
      .filter((r): r is JournalRecord => r !== null);
    const unique = dedupeByIssn(mapped);
    if (!unique.length) return void toast.error("Tidak ada baris dengan judul dan ISSN yang valid");
    const label = kind === "sjr" ? `SJR ${year ?? ""}`.trim() : "Scopus Source List";
    const ok = await confirm({
      title: `Impor ${formatNumber(unique.length)} jurnal dari ${label}?`,
      description:
        "Jurnal dengan ISSN yang sama akan diperbarui, data lain yang sudah ada tetap dipertahankan. Impor berjalan di browser tanpa memakai kuota API.",
      confirmLabel: "Impor",
    });
    if (!ok) return;

    const supabase = createClient();
    setImporting({ done: 0, total: unique.length, label });
    let failed = 0;
    for (let i = 0; i < unique.length; i += BATCH) {
      const chunk = unique.slice(i, i + BATCH);
      const { error } = await supabase.from("journals").upsert(chunk, { onConflict: "user_id,issn" });
      if (error) failed += chunk.length;
      setImporting({ done: Math.min(i + BATCH, unique.length), total: unique.length, label });
    }
    setImporting(null);
    await afterImport();
    if (failed) toast.error(`${formatNumber(failed)} baris gagal diimpor`);
    toast.success(`${formatNumber(unique.length - failed)} jurnal diimpor dari ${label}`);
    router.refresh();
    if (query.trim().length >= 2) void runSearch(query.trim());
  };

  const recheck = async (j: Journal) => {
    const issn = j.issn ?? j.eissn;
    if (!issn) return void toast.error("Jurnal ini belum punya ISSN");
    setChecking(j.id);
    const res = await lookupJournal(issn, true);
    setChecking(null);
    if (!res.ok) return void toast.error(res.error);
    for (const n of res.data!.notices) (n.tone === "warning" ? toast.warning : toast.info)(`${n.source}: ${n.message}`);
    if (res.data!.journal) {
      setResults((list) => list.map((x) => (x.id === j.id ? res.data!.journal! : x)));
      toast.success("Data jurnal diperbarui");
    }
  };

  const remove = async (j: Journal) => {
    const ok = await confirm({ title: `Hapus ${j.title}?`, description: "Paper yang memakai jurnal ini tetap ada.", confirmLabel: "Hapus" });
    if (!ok) return;
    const res = await deleteJournal(j.id);
    if (!res.ok) return void toast.error(res.error);
    setResults((list) => list.filter((x) => x.id !== j.id));
    toast.success("Jurnal dihapus");
    router.refresh();
  };

  const clear = async (source: "csv_sjr" | "csv_scopus") => {
    const ok = await confirm({
      title: `Hapus semua jurnal hasil impor ${SOURCE_LABEL[source]}?`,
      description: "Berguna sebelum mengimpor ulang data tahun terbaru. Paper tidak ikut terhapus.",
      confirmLabel: "Hapus",
    });
    if (!ok) return;
    const res = await clearImportedJournals(source);
    if (!res.ok) return void toast.error(res.error);
    toast.success(`${formatNumber(res.data!.count)} jurnal dihapus`);
    setResults([]);
    router.refresh();
  };

  const changePolicy = async (v: string) => {
    const res = await setNonScopusPolicy(v as NonScopusPolicy);
    if (!res.ok) return void toast.error(res.error);
    toast.success(v === "block" ? "Jurnal non-Scopus kini ditolak" : "Jurnal non-Scopus kini cukup diberi peringatan");
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="size-4" /> Database jurnal
            </CardTitle>
            <CardDescription>
              {formatNumber(counts.total)} jurnal tersimpan ({formatNumber(counts.sjr)} dari CSV SJR,{" "}
              {formatNumber(counts.scopus)} dari CSV Scopus). Pencarian di sini tidak memakai kuota API.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (e.target.value.trim().length < 2) setResults([]);
                  }}
                  placeholder="Cari nama jurnal atau ISSN"
                  className="pl-9"
                  aria-label="Cari jurnal"
                />
                {searching && <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
              </div>
              <Button variant="outline" onClick={() => setDialog((d) => ({ open: true, journal: null, key: d.key + 1 }))}>
                <Plus /> Jurnal
              </Button>
            </div>

            {results.length === 0 ? (
              <EmptyState
                compact
                icon={Search}
                title={query.trim().length >= 2 ? "Tidak ada jurnal yang cocok" : "Ketik untuk mencari"}
                description={
                  query.trim().length >= 2
                    ? "Coba ISSN, atau cek ISSN dari dialog paper agar data diambil dari Scopus, OpenAlex, dan DOAJ."
                    : "Hasil diurutkan dari skor SJR tertinggi."
                }
              />
            ) : (
              <div className="scrollbar-thin overflow-x-auto rounded-xl border">
                <table className="w-full min-w-[760px] text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                      <th className="px-3 py-2 font-medium">Jurnal</th>
                      <th className="px-3 py-2 font-medium">ISSN</th>
                      <th className="px-3 py-2 font-medium">Q</th>
                      <th className="px-3 py-2 font-medium">SJR</th>
                      <th className="px-3 py-2 font-medium">Scopus</th>
                      <th className="px-3 py-2 font-medium">OA</th>
                      <th className="px-3 py-2 font-medium">Sumber</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((j) => (
                      <tr key={j.id} className="border-b last:border-0">
                        <td className="max-w-[280px] px-3 py-2">
                          <p className="truncate font-medium">{j.title}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {[j.publisher, j.country, j.source_type && j.source_type !== "journal" ? j.source_type : null].filter(Boolean).join(" · ") || "-"}
                          </p>
                          {j.categories && (
                            <p className="truncate text-[11px] text-muted-foreground" title={j.categories}>
                              {j.categories}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">
                          {j.issn ?? "-"}
                          {j.eissn && <span className="block text-muted-foreground">{j.eissn}</span>}
                        </td>
                        <td className="px-3 py-2">
                          <QuartileBadge quartile={j.sjr_quartile} />
                        </td>
                        <td className="tabular px-3 py-2">
                          {j.sjr_score != null ? formatNumber(Number(j.sjr_score), 3) : "-"}
                          {j.sjr_year && <span className="block text-[11px] text-muted-foreground">{j.sjr_year}</span>}
                        </td>
                        <td className="px-3 py-2">
                          <ScopusBadge indexed={j.scopus_indexed} />
                          {j.scopus_status && j.scopus_status !== "active" && (
                            <span className="block text-[11px] text-destructive">{j.scopus_status}</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <YesNo value={j.open_access} />
                        </td>
                        <td className="px-3 py-2 text-xs text-muted-foreground">
                          {SOURCE_LABEL[j.data_source] ?? j.data_source}
                          {j.last_checked_at && <span className="block text-[11px]">cek {formatDateTime(j.last_checked_at)}</span>}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => recheck(j)}
                              disabled={checking !== null}
                              aria-label="Cek ulang ke API"
                              title="Cek ulang ke Scopus, OpenAlex, dan DOAJ"
                            >
                              {checking === j.id ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => setDialog((d) => ({ open: true, journal: j, key: d.key + 1 }))}
                              aria-label="Ubah jurnal"
                            >
                              <Pencil />
                            </Button>
                            <Button variant="ghost" size="icon-sm" onClick={() => remove(j)} aria-label="Hapus jurnal">
                              <Trash2 />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="size-4" /> Impor CSV
              </CardTitle>
              <CardDescription>
                Unduh CSV dari scimagojr.com (Journal Rankings, tombol Download data) atau Scopus Source List (simpan
                sebagai CSV). Jenis file dikenali otomatis dari header.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="sjr-year">Tahun data SJR (bila tidak terbaca dari header)</Label>
                <Input id="sjr-year" type="number" min={1999} max={2100} value={sjrYear} onChange={(e) => setSjrYear(e.target.value)} />
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void importFile(file);
                }}
              />
              <Button onClick={() => fileRef.current?.click()} disabled={importing !== null}>
                {importing ? <Loader2 className="animate-spin" /> : <Upload />}
                Pilih file CSV
              </Button>
              {importing && (
                <div className="flex flex-col gap-1.5">
                  <Progress value={(importing.done / importing.total) * 100} />
                  <p className="text-xs text-muted-foreground">
                    {importing.label}: {formatNumber(importing.done)} / {formatNumber(importing.total)}
                  </p>
                </div>
              )}
              {(counts.sjr > 0 || counts.scopus > 0) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {counts.sjr > 0 && (
                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => clear("csv_sjr")}>
                      <Trash2 /> Hapus data SJR
                    </Button>
                  )}
                  {counts.scopus > 0 && (
                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => clear("csv_scopus")}>
                      <Trash2 /> Hapus data Scopus
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Jurnal non-Scopus</CardTitle>
              <CardDescription>Atur apa yang terjadi saat paper diarahkan ke jurnal yang tidak terindeks Scopus.</CardDescription>
            </CardHeader>
            <CardContent>
              <Select value={policy} onValueChange={changePolicy}>
                <SelectTrigger aria-label="Kebijakan jurnal non-Scopus">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="warn">Beri peringatan dan minta konfirmasi</SelectItem>
                  <SelectItem value="block">Tolak, paper tidak bisa disimpan</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        </div>
      </div>

      {dialog.open && (
        <JournalDialog
          key={dialog.key}
          journal={dialog.journal}
          open={dialog.open}
          onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))}
          onSaved={() => {
            if (query.trim().length >= 2) void runSearch(query.trim());
          }}
        />
      )}
    </div>
  );
}
