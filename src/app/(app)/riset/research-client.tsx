"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BookOpenCheck, Columns3, FlaskConical, Library, Plus, Search, Send, ShieldAlert, Table2, Trophy } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { StatTile } from "@/components/dashboard/stat-tile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatPercent } from "@/lib/format";
import { PAPER_STATUSES, PAPER_STATUS_LABELS, type PaperStatus } from "@/lib/research/constants";
import { filterPapers, paperStats, type NonScopusPolicy, type PaperFilters } from "@/lib/research/papers";
import { movePaper } from "./actions";
import { JournalsPanel } from "./journals-panel";
import { PaperDialog } from "./paper-dialog";
import { PapersKanban } from "./papers-kanban";
import { PapersTable } from "./papers-table";
import type { Paper, Revision } from "./shared";

export type ResearchView = "kanban" | "tabel" | "jurnal";

type DialogState = { open: boolean; paper: Paper | null; status: PaperStatus; key: number };

export function ResearchClient({
  userId,
  today,
  papers,
  revisions,
  goals,
  policy,
  journalCounts,
  initialView,
  initialPaperId,
}: {
  userId: string;
  today: string;
  papers: Paper[];
  revisions: Revision[];
  goals: { id: string; title: string }[];
  policy: NonScopusPolicy;
  journalCounts: { total: number; sjr: number; scopus: number };
  initialView: ResearchView;
  initialPaperId: string | null;
}) {
  const router = useRouter();
  const [, startTransition] = React.useTransition();
  const [view, setView] = React.useState<ResearchView>(initialView);
  const [filters, setFilters] = React.useState<PaperFilters>({ q: "", status: "all", quartile: "all", scopus: "all", oa: "all" });
  const [dialog, setDialog] = React.useState<DialogState>(() => {
    const p = initialPaperId ? (papers.find((x) => x.id === initialPaperId) ?? null) : null;
    return { open: Boolean(p), paper: p, status: "idea", key: 0 };
  });
  const [optimistic, applyMove] = React.useOptimistic(
    papers,
    (state: Paper[], m: { id: string; status: PaperStatus; sortOrder: number }) =>
      state.map((p) => (p.id === m.id ? { ...p, status: m.status, sort_order: m.sortOrder } : p)),
  );

  const visible = React.useMemo(() => filterPapers(optimistic, filters), [optimistic, filters]);
  const stats = React.useMemo(() => paperStats(papers), [papers]);
  const filtered = visible.length !== optimistic.length;

  const openPaper = (paper: Paper) => setDialog((d) => ({ open: true, paper, status: paper.status as PaperStatus, key: d.key + 1 }));
  const newPaper = (status: PaperStatus = "idea") => setDialog((d) => ({ open: true, paper: null, status, key: d.key + 1 }));

  const onMove = (paper: Paper, status: PaperStatus, sortOrder: number) =>
    startTransition(async () => {
      applyMove({ id: paper.id, status, sortOrder });
      const res = await movePaper(paper.id, status, sortOrder);
      if (!res.ok) toast.error(res.error);
      else if (status !== paper.status) toast.success(`Dipindah ke ${PAPER_STATUS_LABELS[status]}`);
      router.refresh();
    });

  const changeView = (v: string) => {
    setView(v as ResearchView);
    const url = new URL(window.location.href);
    url.searchParams.set("view", v);
    window.history.replaceState(null, "", url);
  };

  const setFilter = <K extends keyof PaperFilters>(k: K, v: PaperFilters[K]) => setFilters((f) => ({ ...f, [k]: v }));

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Research Tracker"
        description="Lacak paper dari ide sampai terbit, lengkap dengan data jurnal, naskah, dan catatan reviewer."
        actions={
          <Button onClick={() => newPaper()}>
            <Plus /> Paper baru
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatTile label="Total paper" value={stats.total} hint={`${stats.inProgress} sedang berjalan`} icon={FlaskConical} />
        <StatTile label="Di jurnal" value={stats.underReview} hint="Submit, review, revisi" icon={Send} tone="info" />
        <StatTile label="Terbit" value={stats.published} hint={`${stats.q1q2} di Q1/Q2`} icon={Trophy} tone="success" />
        <StatTile
          label="Tingkat diterima"
          value={stats.acceptanceRate == null ? "-" : formatPercent(stats.acceptanceRate)}
          hint="Dari paper yang sudah diputuskan"
          icon={BookOpenCheck}
        />
        <StatTile
          label="Non-Scopus"
          value={stats.nonScopus}
          hint={policy === "block" ? "Kebijakan: tolak" : "Kebijakan: peringatan"}
          icon={ShieldAlert}
          tone={stats.nonScopus ? "destructive" : "default"}
        />
      </div>

      <Tabs value={view} onValueChange={changeView}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <TabsList>
            <TabsTrigger value="kanban">
              <Columns3 /> Kanban
            </TabsTrigger>
            <TabsTrigger value="tabel">
              <Table2 /> Tabel
            </TabsTrigger>
            <TabsTrigger value="jurnal">
              <Library /> Jurnal
            </TabsTrigger>
          </TabsList>
          {view !== "jurnal" && papers.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={filters.q}
                  onChange={(e) => setFilter("q", e.target.value)}
                  placeholder="Cari judul, jurnal, penulis"
                  className="pl-9"
                  aria-label="Cari paper"
                />
              </div>
              {view === "tabel" && (
                <Select value={filters.status} onValueChange={(v) => setFilter("status", v)}>
                  <SelectTrigger className="w-40" aria-label="Filter status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua status</SelectItem>
                    <SelectItem value="active">Sedang berjalan</SelectItem>
                    <SelectItem value="done">Sudah diputuskan</SelectItem>
                    {PAPER_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {PAPER_STATUS_LABELS[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <Select value={filters.quartile} onValueChange={(v) => setFilter("quartile", v)}>
                <SelectTrigger className="w-32" aria-label="Filter quartile">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Q</SelectItem>
                  {["Q1", "Q2", "Q3", "Q4"].map((q) => (
                    <SelectItem key={q} value={q}>
                      {q}
                    </SelectItem>
                  ))}
                  <SelectItem value="none">Tanpa Q</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filters.scopus} onValueChange={(v) => setFilter("scopus", v)}>
                <SelectTrigger className="w-36" aria-label="Filter Scopus">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua indeks</SelectItem>
                  <SelectItem value="indexed">Scopus</SelectItem>
                  <SelectItem value="not_indexed">Non-Scopus</SelectItem>
                  <SelectItem value="unknown">Belum dicek</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filters.oa} onValueChange={(v) => setFilter("oa", v)}>
                <SelectTrigger className="w-32" aria-label="Filter open access">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua akses</SelectItem>
                  <SelectItem value="yes">Open access</SelectItem>
                  <SelectItem value="no">Langganan</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {view !== "jurnal" && papers.length === 0 ? (
          <EmptyState
            className="mt-2"
            icon={FlaskConical}
            title="Belum ada paper"
            description="Tambahkan paper pertama, mulai dari ide atau langsung dari DOI paper yang sudah terbit."
            action={
              <Button onClick={() => newPaper()}>
                <Plus /> Paper baru
              </Button>
            }
          />
        ) : (
          <>
            <TabsContent value="kanban">
              {filtered && <p className="mb-3 text-xs text-muted-foreground">Menampilkan {visible.length} dari {optimistic.length} paper.</p>}
              <PapersKanban papers={visible} today={today} onOpen={openPaper} onCreateIn={newPaper} onMove={onMove} />
            </TabsContent>
            <TabsContent value="tabel">
              {visible.length ? (
                <PapersTable papers={visible} onOpen={openPaper} />
              ) : (
                <EmptyState compact icon={Search} title="Tidak ada paper yang cocok" description="Ubah kata kunci atau filter." />
              )}
            </TabsContent>
          </>
        )}
        <TabsContent value="jurnal">
          <JournalsPanel counts={journalCounts} policy={policy} />
        </TabsContent>
      </Tabs>

      {dialog.open && (
        <PaperDialog
          key={dialog.key}
          open={dialog.open}
          onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
          paper={dialog.paper ? (papers.find((p) => p.id === dialog.paper!.id) ?? dialog.paper) : null}
          defaultStatus={dialog.status}
          revisions={revisions}
          goals={goals}
          policy={policy}
          userId={userId}
        />
      )}
    </div>
  );
}
