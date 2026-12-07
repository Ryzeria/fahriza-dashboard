"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Download, FileUp, Loader2, Pencil, Plus, Quote, RefreshCw, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/date";
import { formatDateTime, formatNumber } from "@/lib/format";
import { MANUSCRIPT_MAX_BYTES, manuscriptPath } from "@/lib/research/papers";
import { deleteRevision, refreshCitations, saveRevision, setManuscript, type RevisionInput } from "./actions";
import { DECISION_LABELS, type Paper, type Revision } from "./shared";

function fileLabel(path: string): string {
  const name = path.split("/").pop() ?? path;
  return name.replace(/^\d+-/, "");
}

function RevisionForm({
  paperId,
  revision,
  nextRound,
  onDone,
}: {
  paperId: string;
  revision: Revision | null;
  nextRound: number;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [form, setForm] = React.useState({
    round: String(revision?.round ?? nextRound),
    decision: revision?.decision ?? "none",
    received_at: revision?.received_at ?? "",
    due_at: revision?.due_at ?? "",
    submitted_at: revision?.submitted_at ?? "",
    reviewer_comments: revision?.reviewer_comments ?? "",
    response_notes: revision?.response_notes ?? "",
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = () =>
    startTransition(async () => {
      const input: RevisionInput = { ...form, decision: form.decision === "none" ? null : form.decision };
      const res = await saveRevision(paperId, revision?.id ?? null, input);
      if (!res.ok) return void toast.error(res.error);
      toast.success(revision ? "Revisi diperbarui" : "Revisi ditambahkan");
      onDone();
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-muted/30 p-3">
      <div className="grid gap-3 sm:grid-cols-5">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="r-round">Ronde</Label>
          <Input id="r-round" type="number" min={1} max={20} value={form.round} onChange={(e) => set("round", e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="r-decision">Keputusan</Label>
          <Select value={form.decision} onValueChange={(v) => set("decision", v)}>
            <SelectTrigger id="r-decision">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Belum ada</SelectItem>
              {Object.entries(DECISION_LABELS).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="r-received">Diterima</Label>
          <Input id="r-received" type="date" value={form.received_at} onChange={(e) => set("received_at", e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="r-due">Tenggat</Label>
          <Input id="r-due" type="date" value={form.due_at} onChange={(e) => set("due_at", e.target.value)} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="r-comments">Catatan reviewer</Label>
          <Textarea id="r-comments" rows={4} value={form.reviewer_comments} onChange={(e) => set("reviewer_comments", e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="r-response">Tanggapan / rencana perbaikan</Label>
          <Textarea id="r-response" rows={4} value={form.response_notes} onChange={(e) => set("response_notes", e.target.value)} />
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="r-submitted">Revisi dikirim</Label>
          <Input id="r-submitted" type="date" value={form.submitted_at} onChange={(e) => set("submitted_at", e.target.value)} className="w-44" />
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onDone}>
            <X /> Batal
          </Button>
          <Button type="button" size="sm" onClick={save} disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Simpan revisi
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ManuscriptPanel({ paper, revisions, userId }: { paper: Paper; revisions: Revision[]; userId: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);
  const [citing, setCiting] = React.useState(false);
  const [editing, setEditing] = React.useState<string | "new" | null>(null);
  const list = revisions.filter((r) => r.paper_id === paper.id).sort((a, b) => b.round - a.round);
  const nextRound = list.length ? Math.max(...list.map((r) => r.round)) + 1 : 1;

  const upload = async (file: File) => {
    if (file.size > MANUSCRIPT_MAX_BYTES) return void toast.error("Ukuran file maksimal 50 MB");
    setUploading(true);
    const supabase = createClient();
    const path = manuscriptPath(userId, paper.id, file.name);
    const { error } = await supabase.storage.from("manuscripts").upload(path, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });
    if (error) {
      setUploading(false);
      return void toast.error(`Gagal mengunggah: ${error.message}`);
    }
    const res = await setManuscript(paper.id, path);
    setUploading(false);
    if (!res.ok) {
      await supabase.storage.from("manuscripts").remove([path]);
      return void toast.error(res.error);
    }
    toast.success("Naskah diunggah");
    router.refresh();
  };

  const download = async () => {
    if (!paper.manuscript_path) return;
    const supabase = createClient();
    const { data, error } = await supabase.storage
      .from("manuscripts")
      .createSignedUrl(paper.manuscript_path, 60, { download: fileLabel(paper.manuscript_path) });
    if (error || !data) return void toast.error(error?.message ?? "Tautan unduhan gagal dibuat");
    window.open(data.signedUrl, "_blank", "noopener");
  };

  const removeFile = async () => {
    const ok = await confirm({ title: "Hapus file naskah?", description: "File di Storage akan dihapus permanen.", confirmLabel: "Hapus" });
    if (!ok) return;
    const res = await setManuscript(paper.id, null);
    if (!res.ok) return void toast.error(res.error);
    toast.success("File naskah dihapus");
    router.refresh();
  };

  const updateCitations = async (force: boolean) => {
    setCiting(true);
    const res = await refreshCitations(paper.id, force);
    setCiting(false);
    if (!res.ok) return void toast.error(res.error);
    if (res.data?.notice) toast.info(res.data.notice);
    else toast.success(`Sitasi: ${formatNumber(res.data!.count)} (${res.data!.source === "openalex" ? "OpenAlex" : "Crossref"})`);
    router.refresh();
  };

  const removeRevision = async (r: Revision) => {
    const ok = await confirm({ title: `Hapus revisi ronde ${r.round}?`, confirmLabel: "Hapus" });
    if (!ok) return;
    const res = await deleteRevision(r.id);
    if (!res.ok) return void toast.error(res.error);
    toast.success("Revisi dihapus");
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-xl border p-3">
          <p className="text-sm font-medium">File naskah</p>
          {paper.manuscript_path ? (
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{fileLabel(paper.manuscript_path)}</span>
              <Button type="button" variant="outline" size="icon-sm" onClick={download} aria-label="Unduh naskah">
                <Download />
              </Button>
              <Button type="button" variant="ghost" size="icon-sm" onClick={removeFile} aria-label="Hapus naskah">
                <Trash2 />
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Belum ada file. PDF, Word, LaTeX, atau ZIP, maksimal 50 MB.</p>
          )}
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            accept=".pdf,.doc,.docx,.tex,.zip"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void upload(file);
            }}
          />
          <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => inputRef.current?.click()} disabled={uploading}>
            {uploading ? <Loader2 className="animate-spin" /> : <FileUp />}
            {paper.manuscript_path ? "Ganti file" : "Unggah file"}
          </Button>
        </div>

        <div className="flex flex-col gap-2 rounded-xl border p-3">
          <p className="flex items-center gap-1.5 text-sm font-medium">
            <Quote className="size-4" /> Sitasi
          </p>
          <p className="tabular text-2xl font-bold">{paper.citation_count == null ? "-" : formatNumber(paper.citation_count)}</p>
          <p className="text-xs text-muted-foreground">
            {paper.citations_checked_at
              ? `Diperbarui ${formatDateTime(paper.citations_checked_at)}. Cache 7 hari.`
              : paper.doi
                ? "Belum pernah dicek."
                : "Isi DOI di tab Detail untuk mengambil jumlah sitasi."}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit"
            disabled={!paper.doi || citing}
            onClick={() => updateCitations(Boolean(paper.citations_checked_at))}
          >
            {citing ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            Perbarui sitasi
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Riwayat revisi</p>
          {editing === null && (
            <Button type="button" variant="outline" size="sm" onClick={() => setEditing("new")}>
              <Plus /> Ronde {nextRound}
            </Button>
          )}
        </div>
        {editing === "new" && <RevisionForm paperId={paper.id} revision={null} nextRound={nextRound} onDone={() => setEditing(null)} />}
        {list.length === 0 && editing !== "new" && (
          <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
            Belum ada catatan reviewer. Tambahkan setiap kali menerima keputusan dari editor.
          </p>
        )}
        <ul className="flex flex-col gap-2">
          {list.map((r) =>
            editing === r.id ? (
              <li key={r.id}>
                <RevisionForm paperId={paper.id} revision={r} nextRound={nextRound} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li key={r.id} className="flex flex-col gap-2 rounded-xl border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">Ronde {r.round}</span>
                  {r.decision && (
                    <Badge variant={r.decision === "accept" ? "success" : r.decision === "reject" ? "destructive" : "warning"}>
                      {DECISION_LABELS[r.decision]}
                    </Badge>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {r.received_at && `Diterima ${formatDate(r.received_at)}`}
                    {r.due_at && ` · tenggat ${formatDate(r.due_at)}`}
                    {r.submitted_at && ` · dikirim ${formatDate(r.submitted_at)}`}
                  </span>
                  <span className="ml-auto flex gap-1">
                    <Button type="button" variant="ghost" size="icon-sm" onClick={() => setEditing(r.id)} aria-label="Ubah revisi">
                      <Pencil />
                    </Button>
                    <Button type="button" variant="ghost" size="icon-sm" onClick={() => removeRevision(r)} aria-label="Hapus revisi">
                      <Trash2 />
                    </Button>
                  </span>
                </div>
                {r.reviewer_comments && <p className="text-sm whitespace-pre-wrap">{r.reviewer_comments}</p>}
                {r.response_notes && (
                  <p className="border-l-2 pl-3 text-sm whitespace-pre-wrap text-muted-foreground">{r.response_notes}</p>
                )}
              </li>
            ),
          )}
        </ul>
      </section>
    </div>
  );
}
