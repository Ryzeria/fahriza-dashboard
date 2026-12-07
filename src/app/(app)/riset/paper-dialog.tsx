"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Globe, Info, Loader2, Search, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/format";
import { PAPER_STATUSES, PAPER_STATUS_LABELS, type PaperStatus } from "@/lib/research/constants";
import { authorsToText, type NonScopusPolicy } from "@/lib/research/papers";
import type { JournalCandidate } from "@/lib/research/sources";
import {
  deletePaper,
  fetchDoi,
  lookupJournal,
  savePaper,
  searchJournalsOnline,
  searchLocalJournals,
  type LookupNotice,
} from "./actions";
import { ManuscriptPanel } from "./manuscript-panel";
import { QuartileBadge, ScopusBadge, type Journal, type Paper, type Revision } from "./shared";

type TriState = "unknown" | "true" | "false";
const tri = (v: boolean | null | undefined): TriState => (v === true ? "true" : v === false ? "false" : "unknown");
const fromTri = (v: TriState): boolean | null => (v === "true" ? true : v === "false" ? false : null);

function emptyForm(paper: Paper | null, status: PaperStatus) {
  return {
    title: paper?.title ?? "",
    field: paper?.field ?? "",
    authors_text: authorsToText(paper?.authors),
    status: (paper?.status ?? status) as PaperStatus,
    journal_id: paper?.journal_id ?? "",
    journal_name: paper?.journal_name ?? "",
    publisher: paper?.publisher ?? "",
    issn: paper?.issn ?? "",
    quartile: paper?.quartile ?? "none",
    scopus_indexed: tri(paper?.scopus_indexed),
    open_access: tri(paper?.open_access),
    apc_required: tri(paper?.apc_required),
    apc_amount: paper?.apc_amount != null ? String(paper.apc_amount) : "",
    apc_currency: paper?.apc_currency ?? "",
    start_date: paper?.start_date ?? "",
    target_date: paper?.target_date ?? "",
    submitted_at: paper?.submitted_at ?? "",
    decision_at: paper?.decision_at ?? "",
    published_at: paper?.published_at ?? "",
    doi: paper?.doi ?? "",
    goal_id: paper?.goal_id ?? "none",
    notes: paper?.notes ?? "",
  };
}
type Form = ReturnType<typeof emptyForm>;

function Field({ label, htmlFor, children, className }: { label: string; htmlFor?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

function TriSelect({ id, value, onChange, yes = "Ya", no = "Tidak" }: { id: string; value: TriState; onChange: (v: TriState) => void; yes?: string; no?: string }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as TriState)}>
      <SelectTrigger id={id}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="unknown">Belum diketahui</SelectItem>
        <SelectItem value="true">{yes}</SelectItem>
        <SelectItem value="false">{no}</SelectItem>
      </SelectContent>
    </Select>
  );
}

export function PaperDialog({
  open,
  onOpenChange,
  paper,
  defaultStatus,
  revisions,
  goals,
  policy,
  userId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  paper: Paper | null;
  defaultStatus: PaperStatus;
  revisions: Revision[];
  goals: { id: string; title: string }[];
  policy: NonScopusPolicy;
  userId: string;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = React.useTransition();
  const [busy, setBusy] = React.useState<null | "issn" | "doi" | "online">(null);
  const [form, setForm] = React.useState<Form>(() => emptyForm(paper, defaultStatus));
  const [notices, setNotices] = React.useState<LookupNotice[]>([]);
  const [localResults, setLocalResults] = React.useState<Journal[]>([]);
  const [onlineResults, setOnlineResults] = React.useState<JournalCandidate[]>([]);
  const [journalQuery, setJournalQuery] = React.useState("");
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  // Pencarian jurnal lokal dengan debounce; tidak memakai kuota API.
  React.useEffect(() => {
    const q = journalQuery.trim();
    if (q.length < 2) return;
    const handle = window.setTimeout(async () => {
      const res = await searchLocalJournals(q, 8);
      if (res.ok) setLocalResults(res.data ?? []);
    }, 400);
    return () => window.clearTimeout(handle);
  }, [journalQuery]);

  const applyJournal = (j: Journal) => {
    setForm((f) => ({
      ...f,
      journal_id: j.id,
      journal_name: j.title,
      publisher: j.publisher ?? f.publisher,
      issn: j.issn ?? j.eissn ?? f.issn,
      quartile: j.sjr_quartile ?? f.quartile,
      scopus_indexed: j.scopus_indexed == null ? f.scopus_indexed : tri(j.scopus_indexed),
      open_access: j.open_access == null ? f.open_access : tri(j.open_access),
      apc_required: j.apc_required == null ? f.apc_required : tri(j.apc_required),
      apc_amount: j.apc_amount != null ? String(j.apc_amount) : f.apc_amount,
      apc_currency: j.apc_currency ?? f.apc_currency,
    }));
    setLocalResults([]);
    setOnlineResults([]);
    setJournalQuery("");
  };

  const checkIssn = async (issn: string, force = false) => {
    if (!issn.trim()) return void toast.error("Isi ISSN terlebih dahulu");
    setBusy("issn");
    const res = await lookupJournal(issn, force);
    setBusy(null);
    if (!res.ok) return void toast.error(res.error);
    const { journal, notices: n, fromLocal } = res.data!;
    setNotices(fromLocal ? [{ source: "Database lokal", message: "Data diambil dari database jurnal lokal (SJR) tanpa memakai kuota API. Pakai Cek ulang ke API bila butuh status Scopus terbaru, DOAJ, dan APC.", tone: "info" }] : n);
    if (journal) {
      applyJournal(journal);
      if (journal.scopus_indexed === false) toast.warning("Jurnal ini tidak terindeks Scopus");
      else toast.success("Data jurnal terisi");
    }
  };

  const searchOnline = async () => {
    setBusy("online");
    const res = await searchJournalsOnline(journalQuery || form.journal_name);
    setBusy(null);
    if (!res.ok) return void toast.error(res.error);
    setOnlineResults(res.data!.results);
    if (res.data!.notice) setNotices([{ source: "OpenAlex", message: res.data!.notice, tone: "info" }]);
    if (!res.data!.results.length) toast.info("Tidak ada jurnal yang cocok di OpenAlex");
  };

  const fillFromDoi = async () => {
    if (!form.doi.trim()) return void toast.error("Isi DOI terlebih dahulu");
    setBusy("doi");
    const res = await fetchDoi(form.doi);
    setBusy(null);
    if (!res.ok) return void toast.error(res.error);
    const w = res.data!.work;
    setForm((f) => ({
      ...f,
      title: f.title || w.title || "",
      authors_text: f.authors_text || w.authors.join("\n"),
      journal_name: f.journal_name || w.journal || "",
      issn: f.issn || w.issn || "",
      publisher: f.publisher || w.publisher || "",
      published_at: f.published_at || (w.year && f.status === "published" ? `${w.year}-01-01` : ""),
    }));
    toast.success(w.issn ? "Data DOI terisi. Tekan Cek ISSN untuk melengkapi data jurnal." : "Data DOI terisi");
  };

  const submit = (e: React.FormEvent, confirmed = false) => {
    e.preventDefault();
    startTransition(async () => {
      const payload = {
        ...form,
        journal_id: form.journal_id || null,
        quartile: form.quartile === "none" ? null : form.quartile,
        goal_id: form.goal_id === "none" ? null : form.goal_id,
        scopus_indexed: fromTri(form.scopus_indexed),
        open_access: fromTri(form.open_access),
        apc_required: fromTri(form.apc_required),
      };
      const res = await savePaper(paper?.id ?? null, payload, { confirmNonScopus: confirmed });
      if (!res.ok) {
        if (res.needsConfirmation) {
          const ok = await confirm({
            title: "Jurnal tidak terindeks Scopus",
            description:
              "Jurnal tujuan paper ini tidak terindeks Scopus. Publikasi di jurnal non-Scopus biasanya tidak dihitung untuk syarat kelulusan atau penilaian kinerja. Tetap simpan?",
            confirmLabel: "Tetap simpan",
          });
          if (ok) submit(e, true);
          return;
        }
        return void toast.error(res.error);
      }
      toast.success(paper ? "Paper diperbarui" : "Paper ditambahkan");
      onOpenChange(false);
      router.refresh();
    });
  };

  const remove = async () => {
    if (!paper) return;
    const ok = await confirm({
      title: "Hapus paper?",
      description: "Paper, riwayat revisi, dan file naskahnya akan dihapus permanen.",
      confirmLabel: "Hapus",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await deletePaper(paper.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Paper dihapus");
      onOpenChange(false);
      router.refresh();
    });
  };

  const nonScopus = form.scopus_indexed === "false";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{paper ? "Ubah paper" : "Paper baru"}</DialogTitle>
          <DialogDescription>
            Isi data paper, lalu lengkapi jurnal tujuan dari ISSN. Data jurnal dicari di database lokal dulu sebelum
            memakai API.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="detail">
          <TabsList>
            <TabsTrigger value="detail">Detail</TabsTrigger>
            <TabsTrigger value="jurnal">Jurnal</TabsTrigger>
            <TabsTrigger value="naskah" disabled={!paper}>
              Naskah & revisi
            </TabsTrigger>
          </TabsList>

          <form id="paper-form" onSubmit={submit}>
            <TabsContent value="detail" forceMount className="data-[state=inactive]:hidden">
              <div className="flex flex-col gap-4">
                <Field label="Judul" htmlFor="p-title">
                  <Input
                    id="p-title"
                    value={form.title}
                    onChange={(e) => set("title", e.target.value)}
                    required
                    maxLength={500}
                    autoFocus={!paper}
                    placeholder="Judul paper"
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Penulis (satu per baris, * untuk corresponding)" htmlFor="p-authors">
                    <Textarea
                      id="p-authors"
                      rows={4}
                      value={form.authors_text}
                      onChange={(e) => set("authors_text", e.target.value)}
                      placeholder={"Achmad Fahriza*\nNama pembimbing"}
                    />
                  </Field>
                  <div className="flex flex-col gap-4">
                    <Field label="Bidang / topik" htmlFor="p-field">
                      <Input id="p-field" value={form.field} onChange={(e) => set("field", e.target.value)} maxLength={200} />
                    </Field>
                    <div className="grid grid-cols-2 gap-4">
                      <Field label="Status" htmlFor="p-status">
                        <Select value={form.status} onValueChange={(v) => set("status", v as PaperStatus)}>
                          <SelectTrigger id="p-status">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {PAPER_STATUSES.map((s) => (
                              <SelectItem key={s} value={s}>
                                {PAPER_STATUS_LABELS[s]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                      <Field label="Target" htmlFor="p-goal">
                        <Select value={form.goal_id} onValueChange={(v) => set("goal_id", v)}>
                          <SelectTrigger id="p-goal">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Tanpa target</SelectItem>
                            {goals.map((g) => (
                              <SelectItem key={g.id} value={g.id}>
                                {g.title}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                    </div>
                  </div>
                </div>

                <Field label="DOI" htmlFor="p-doi">
                  <div className="flex gap-2">
                    <Input
                      id="p-doi"
                      value={form.doi}
                      onChange={(e) => set("doi", e.target.value)}
                      placeholder="10.xxxx/xxxxx"
                      className="font-mono"
                    />
                    <Button type="button" variant="outline" onClick={fillFromDoi} disabled={busy !== null}>
                      {busy === "doi" ? <Loader2 className="animate-spin" /> : <Sparkles />}
                      Isi dari DOI
                    </Button>
                  </div>
                </Field>

                <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
                  {(
                    [
                      ["start_date", "Mulai"],
                      ["target_date", "Target selesai"],
                      ["submitted_at", "Submit"],
                      ["decision_at", "Keputusan"],
                      ["published_at", "Terbit"],
                    ] as const
                  ).map(([key, label]) => (
                    <Field key={key} label={label} htmlFor={`p-${key}`}>
                      <Input id={`p-${key}`} type="date" value={form[key]} onChange={(e) => set(key, e.target.value)} />
                    </Field>
                  ))}
                </div>

                <Field label="Catatan" htmlFor="p-notes">
                  <Textarea id="p-notes" rows={3} value={form.notes} onChange={(e) => set("notes", e.target.value)} maxLength={20000} />
                </Field>
              </div>
            </TabsContent>

            <TabsContent value="jurnal" forceMount className="data-[state=inactive]:hidden">
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2 rounded-xl border bg-muted/30 p-3">
                  <Label htmlFor="p-jsearch">Cari jurnal</Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="p-jsearch"
                        value={journalQuery}
                        onChange={(e) => {
                          setJournalQuery(e.target.value);
                          if (e.target.value.trim().length < 2) setLocalResults([]);
                        }}
                        placeholder="Nama jurnal atau ISSN (database lokal)"
                        className="pl-9"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={searchOnline}
                      disabled={busy !== null || (journalQuery || form.journal_name).trim().length < 3}
                    >
                      {busy === "online" ? <Loader2 className="animate-spin" /> : <Globe />}
                      Cari online
                    </Button>
                  </div>
                  {localResults.length > 0 && (
                    <ul className="flex flex-col divide-y rounded-lg border bg-card">
                      {localResults.map((j) => (
                        <li key={j.id}>
                          <button
                            type="button"
                            onClick={() => applyJournal(j)}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent"
                          >
                            <span className="min-w-0 flex-1 truncate">{j.title}</span>
                            <span className="font-mono text-xs text-muted-foreground">{j.issn ?? j.eissn}</span>
                            <QuartileBadge quartile={j.sjr_quartile} />
                            <ScopusBadge indexed={j.scopus_indexed} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {onlineResults.length > 0 && (
                    <ul className="flex flex-col divide-y rounded-lg border bg-card">
                      {onlineResults.map((c) => (
                        <li key={`${c.title}-${c.issn}`}>
                          <button
                            type="button"
                            disabled={!c.issn || busy !== null}
                            onClick={() => c.issn && checkIssn(c.issn)}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent disabled:opacity-50"
                          >
                            <span className="min-w-0 flex-1 truncate">{c.title}</span>
                            <span className="truncate text-xs text-muted-foreground">{c.publisher}</span>
                            <span className="font-mono text-xs text-muted-foreground">{c.issn ?? "tanpa ISSN"}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Pencarian lokal berjalan saat mengetik. Cari online memakai OpenAlex dan hanya dijalankan saat tombol
                    ditekan.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
                  <Field label="Nama jurnal" htmlFor="p-jname">
                    <Input
                      id="p-jname"
                      value={form.journal_name}
                      onChange={(e) => setForm((f) => ({ ...f, journal_name: e.target.value, journal_id: "" }))}
                      maxLength={300}
                    />
                  </Field>
                  <Field label="ISSN" htmlFor="p-issn">
                    <div className="flex gap-2">
                      <Input
                        id="p-issn"
                        value={form.issn}
                        onChange={(e) => set("issn", e.target.value)}
                        placeholder="1234-567X"
                        className="font-mono"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => checkIssn(form.issn)}
                        disabled={busy !== null}
                        aria-label="Cek ISSN"
                        title="Cek ISSN"
                      >
                        {busy === "issn" ? <Loader2 className="animate-spin" /> : <Search />}
                      </Button>
                    </div>
                  </Field>
                </div>

                {notices.length > 0 && (
                  <ul className="flex flex-col gap-1.5">
                    {notices.map((n, i) => (
                      <li
                        key={i}
                        className={cn(
                          "flex items-start gap-2 rounded-lg px-3 py-2 text-xs",
                          n.tone === "warning" ? "bg-warning/12" : "bg-info/10",
                        )}
                      >
                        {n.tone === "warning" ? (
                          <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" />
                        ) : (
                          <Info className="mt-0.5 size-3.5 shrink-0 text-info" />
                        )}
                        <span>
                          <strong className="font-medium">{n.source}:</strong> {n.message}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {form.issn && (
                  <div className="flex justify-end">
                    <Button type="button" variant="link" size="sm" onClick={() => checkIssn(form.issn, true)} disabled={busy !== null}>
                      Cek ulang ke API (abaikan cache)
                    </Button>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="Penerbit" htmlFor="p-publisher" className="sm:col-span-2">
                    <Input id="p-publisher" value={form.publisher} onChange={(e) => set("publisher", e.target.value)} maxLength={300} />
                  </Field>
                  <Field label="Quartile (SJR)" htmlFor="p-q">
                    <Select value={form.quartile} onValueChange={(v) => set("quartile", v)}>
                      <SelectTrigger id="p-q">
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
                  </Field>
                  <Field label="Terindeks Scopus" htmlFor="p-scopus">
                    <TriSelect id="p-scopus" value={form.scopus_indexed} onChange={(v) => set("scopus_indexed", v)} />
                  </Field>
                  <Field label="Open access" htmlFor="p-oa">
                    <TriSelect id="p-oa" value={form.open_access} onChange={(v) => set("open_access", v)} />
                  </Field>
                  <Field label="Ada APC" htmlFor="p-apc">
                    <TriSelect id="p-apc" value={form.apc_required} onChange={(v) => set("apc_required", v)} />
                  </Field>
                  <Field label="Nominal APC" htmlFor="p-apc-amount">
                    <Input
                      id="p-apc-amount"
                      type="number"
                      min={0}
                      step="0.01"
                      value={form.apc_amount}
                      onChange={(e) => set("apc_amount", e.target.value)}
                    />
                  </Field>
                  <Field label="Mata uang" htmlFor="p-apc-cur">
                    <Input
                      id="p-apc-cur"
                      value={form.apc_currency}
                      onChange={(e) => set("apc_currency", e.target.value.toUpperCase())}
                      maxLength={8}
                      placeholder="USD"
                    />
                  </Field>
                </div>

                {nonScopus && (
                  <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/8 p-3 text-sm">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
                    <div>
                      <p className="font-medium text-destructive">Jurnal tidak terindeks Scopus</p>
                      <p className="text-muted-foreground">
                        {policy === "block"
                          ? "Kebijakan riset saat ini menolak jurnal non-Scopus, jadi paper tidak bisa disimpan dengan jurnal ini."
                          : "Paper tetap bisa disimpan setelah konfirmasi, tetapi pertimbangkan jurnal lain yang terindeks Scopus."}
                      </p>
                    </div>
                  </div>
                )}
                {form.apc_amount && Number(form.apc_amount) > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Perkiraan APC: {form.apc_currency || "USD"} {formatNumber(Number(form.apc_amount), 2)}
                  </p>
                )}
              </div>
            </TabsContent>
          </form>

          {paper && (
            <TabsContent value="naskah">
              <ManuscriptPanel paper={paper} revisions={revisions} userId={userId} />
            </TabsContent>
          )}
        </Tabs>

        <DialogFooter className="gap-2 sm:justify-between">
          {paper ? (
            <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={remove} disabled={pending}>
              <Trash2 /> Hapus
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" form="paper-form" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />}
              Simpan
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
