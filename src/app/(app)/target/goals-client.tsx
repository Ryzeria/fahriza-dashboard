"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  FlaskConical,
  FolderKanban,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Repeat,
  Target,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { formatDate, relativeDue } from "@/lib/date";
import { formatPercent } from "@/lib/format";
import { PAPER_STATUS_LABELS } from "@/lib/research/constants";
import type { Row } from "@/lib/supabase/types";
import { deleteGoal, saveGoal, type GoalInput } from "./actions";

export type GoalView = {
  goal: Row<"goals">;
  projects: { id: string; name: string; color: string; status: string; total: number; done: number }[];
  habits: { id: string; name: string; color: string; consistency: number | null }[];
  papers: { id: string; title: string; status: string }[];
  progress: { value: number; auto: boolean };
};

const AREAS = ["Karier", "Riset", "Akademik", "Kesehatan", "Keuangan", "Pribadi"];
const STATUS_LABEL: Record<string, string> = {
  active: "Aktif",
  paused: "Ditunda",
  achieved: "Tercapai",
  dropped: "Dibatalkan",
};
const STATUS_VARIANT: Record<string, "info" | "secondary" | "success" | "destructive"> = {
  active: "info",
  paused: "secondary",
  achieved: "success",
  dropped: "destructive",
};

function GoalDialog({ goal, onClose }: { goal: Row<"goals"> | null; onClose: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [form, setForm] = React.useState<GoalInput>({
    title: goal?.title ?? "",
    description: goal?.description ?? "",
    area: goal?.area ?? "",
    status: (goal?.status ?? "active") as GoalInput["status"],
    start_date: goal?.start_date ?? "",
    target_date: goal?.target_date ?? "",
    progress: goal?.progress ?? 0,
  });
  const set = <K extends keyof GoalInput>(k: K, v: GoalInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveGoal(goal?.id ?? null, form);
      if (!res.ok) return void toast.error(res.error);
      toast.success(goal ? "Target diperbarui" : "Target dibuat");
      onClose();
      router.refresh();
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{goal ? "Ubah target" : "Target baru"}</DialogTitle>
          <DialogDescription>
            Hubungkan proyek, habit, atau paper ke target ini dari halaman masing-masing agar progresnya dihitung
            otomatis.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="g-title">Judul</Label>
            <Input
              id="g-title"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder="Misalnya: Terbit 2 paper Q1 tahun ini"
              required
              maxLength={200}
              autoFocus
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="g-area">Area</Label>
              <Select value={form.area || "none"} onValueChange={(v) => set("area", v === "none" ? "" : v)}>
                <SelectTrigger id="g-area">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Tanpa area</SelectItem>
                  {AREAS.map((a) => (
                    <SelectItem key={a} value={a}>
                      {a}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="g-status">Status</Label>
              <Select value={form.status} onValueChange={(v) => set("status", v as GoalInput["status"])}>
                <SelectTrigger id="g-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS_LABEL).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="g-start">Mulai</Label>
              <Input
                id="g-start"
                type="date"
                value={form.start_date ?? ""}
                onChange={(e) => set("start_date", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="g-target">Target tercapai</Label>
              <Input
                id="g-target"
                type="date"
                value={form.target_date ?? ""}
                onChange={(e) => set("target_date", e.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="g-progress">Progres manual: {form.progress}%</Label>
            <input
              id="g-progress"
              type="range"
              min={0}
              max={100}
              step={5}
              value={form.progress}
              onChange={(e) => set("progress", Number(e.target.value))}
              className="accent-[var(--primary)]"
            />
            <p className="text-xs text-muted-foreground">
              Dipakai hanya jika belum ada proyek, habit, atau paper yang terhubung.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="g-desc">Deskripsi dan kriteria berhasil</Label>
            <Textarea
              id="g-desc"
              value={form.description ?? ""}
              onChange={(e) => set("description", e.target.value)}
              rows={3}
              maxLength={5000}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />}
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function GoalsClient({
  today,
  goals,
  initialGoalId,
}: {
  today: string;
  goals: GoalView[];
  initialGoalId: string | null;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [, startTransition] = React.useTransition();
  const [filter, setFilter] = React.useState<"active" | "done" | "all">("active");
  const [dialog, setDialog] = React.useState<{ key: number; goal: Row<"goals"> | null } | null>(null);

  const visible = goals.filter((g) =>
    filter === "all"
      ? true
      : filter === "active"
        ? ["active", "paused"].includes(g.goal.status)
        : ["achieved", "dropped"].includes(g.goal.status),
  );

  const remove = async (g: Row<"goals">) => {
    if (
      !(await confirm({
        title: "Hapus target?",
        description: `"${g.title}" akan dihapus. Proyek, habit, dan paper yang terhubung tetap ada.`,
      }))
    )
      return;
    startTransition(async () => {
      const res = await deleteGoal(g.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Target dihapus");
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Target Jangka Panjang"
        description="Target besar yang progresnya dihitung dari proyek, habit, dan paper yang terhubung."
        actions={
          <Button onClick={() => setDialog({ key: Date.now(), goal: null })}>
            <Plus /> Target baru
          </Button>
        }
      />

      <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
        <TabsList>
          <TabsTrigger value="active">Berjalan</TabsTrigger>
          <TabsTrigger value="done">Selesai</TabsTrigger>
          <TabsTrigger value="all">Semua</TabsTrigger>
        </TabsList>
      </Tabs>

      {visible.length === 0 ? (
        <EmptyState
          icon={Target}
          title={goals.length ? "Tidak ada target di filter ini" : "Belum ada target"}
          description="Tulis target besar, misalnya lulus S2 tepat waktu atau terbit 2 paper Q1, lalu hubungkan proyek dan habit pendukungnya."
          action={
            <Button onClick={() => setDialog({ key: Date.now(), goal: null })}>
              <Plus /> Buat target
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visible.map(({ goal: g, projects, habits, papers, progress }) => (
            <div
              key={g.id}
              className={cn(
                "flex animate-fade-in flex-col gap-4 rounded-2xl border bg-card p-5 shadow-card transition-shadow hover:shadow-card-hover",
                initialGoalId === g.id && "ring-2 ring-primary/40",
              )}
            >
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
                  <Target className="size-5" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <p className="font-semibold">{g.title}</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={STATUS_VARIANT[g.status] ?? "secondary"}>
                      {STATUS_LABEL[g.status] ?? g.status}
                    </Badge>
                    {g.area && <Badge variant="outline">{g.area}</Badge>}
                    {g.target_date && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <CalendarClock className="size-3.5" />
                        {formatDate(g.target_date)} ({relativeDue(g.target_date, today)})
                      </span>
                    )}
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-sm" aria-label={`Menu target ${g.title}`}>
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setDialog({ key: Date.now(), goal: g })}>
                      <Pencil /> Ubah
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => remove(g)}>
                      <Trash2 /> Hapus
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{progress.auto ? "Progres otomatis" : "Progres manual"}</span>
                  <span className="tabular font-semibold">{formatPercent(progress.value)}</span>
                </div>
                <Progress
                  value={progress.value * 100}
                  indicatorClassName={g.status === "achieved" ? "bg-success" : undefined}
                />
              </div>

              {g.description && <p className="text-sm whitespace-pre-line text-muted-foreground">{g.description}</p>}

              {(projects.length > 0 || habits.length > 0 || papers.length > 0) && (
                <div className="flex flex-col gap-2 border-t pt-3">
                  {projects.map((p) => (
                    <Link
                      key={p.id}
                      href={`/proyek?project=${p.id}`}
                      className="flex items-center gap-2 rounded-md text-sm hover:underline"
                    >
                      <FolderKanban className="size-4 text-muted-foreground" />
                      <span className="size-2 rounded-full" style={{ backgroundColor: p.color }} />
                      <span className="flex-1 truncate">{p.name}</span>
                      <span className="tabular text-xs text-muted-foreground">
                        {p.done}/{p.total} tugas
                      </span>
                    </Link>
                  ))}
                  {habits.map((h) => (
                    <Link
                      key={h.id}
                      href={`/habit?habit=${h.id}`}
                      className="flex items-center gap-2 rounded-md text-sm hover:underline"
                    >
                      <Repeat className="size-4 text-muted-foreground" />
                      <span className="size-2 rounded-full" style={{ backgroundColor: h.color }} />
                      <span className="flex-1 truncate">{h.name}</span>
                      <span className="tabular text-xs text-muted-foreground">
                        {h.consistency === null ? "-" : formatPercent(h.consistency)} konsisten
                      </span>
                    </Link>
                  ))}
                  {papers.map((p) => (
                    <Link
                      key={p.id}
                      href={`/riset?paper=${p.id}`}
                      className="flex items-center gap-2 rounded-md text-sm hover:underline"
                    >
                      <FlaskConical className="size-4 text-muted-foreground" />
                      <span className="flex-1 truncate">{p.title}</span>
                      <span className="text-xs text-muted-foreground">{PAPER_STATUS_LABELS[p.status] ?? p.status}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {dialog && <GoalDialog key={dialog.key} goal={dialog.goal} onClose={() => setDialog(null)} />}
    </div>
  );
}
