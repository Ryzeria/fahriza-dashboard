"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Clock, Loader2, Play, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { formatDuration, splitDueAt } from "@/lib/tasks/dates";
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/tasks/constants";
import { saveTask } from "./actions";
import { DueBadge, PriorityIcon } from "./shared";
import type { Label as LabelRow, Project, Task, TimeEntry } from "./types";
import type { TaskHandlers } from "./workspace";

export type TaskDefaults = { project_id?: string | null; parent_id?: string | null; status?: TaskStatus };

export function TaskDialog({
  open,
  onOpenChange,
  task,
  defaults,
  projects,
  labels,
  tasks,
  entries,
  today,
  handlers,
  onOpenTask,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: Task | null;
  defaults?: TaskDefaults;
  projects: Project[];
  labels: LabelRow[];
  tasks: Task[];
  entries: TimeEntry[];
  today: string;
  handlers: TaskHandlers;
  onOpenTask: (task: Task) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const due = splitDueAt(task?.due_at);
  const [form, setForm] = React.useState({
    title: task?.title ?? "",
    description: task?.description ?? "",
    project_id: task?.project_id ?? defaults?.project_id ?? "none",
    parent_id: task?.parent_id ?? defaults?.parent_id ?? "none",
    status: (task?.status ?? defaults?.status ?? "todo") as TaskStatus,
    priority: (task?.priority ?? "medium") as TaskPriority,
    start_date: task?.start_date ?? "",
    due_date: due.date,
    due_time: due.time,
    estimate_minutes: task?.estimate_minutes ? String(task.estimate_minutes) : "",
    label_ids: task?.label_ids ?? [],
  });
  const [subtaskTitle, setSubtaskTitle] = React.useState("");
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const parentOptions = tasks.filter(
    (t) =>
      !t.parent_id &&
      t.id !== task?.id &&
      (form.project_id === "none" ? !t.project_id : t.project_id === form.project_id),
  );
  const subtasks = task ? tasks.filter((t) => t.parent_id === task.id) : [];
  const parent = task?.parent_id ? tasks.find((t) => t.id === task.parent_id) : null;
  const spentSeconds = task
    ? entries.filter((e) => e.task_id === task.id).reduce((acc, e) => acc + (e.duration_seconds ?? 0), 0)
    : 0;

  const toggleLabel = (id: string) =>
    set("label_ids", form.label_ids.includes(id) ? form.label_ids.filter((x) => x !== id) : [...form.label_ids, id]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveTask(task?.id ?? null, {
        ...form,
        project_id: form.project_id === "none" ? null : form.project_id,
        parent_id: form.parent_id === "none" ? null : form.parent_id,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(task ? "Tugas diperbarui" : "Tugas dibuat");
      onOpenChange(false);
      router.refresh();
    });
  };

  const addSubtask = (e: { preventDefault: () => void }) => {
    e.preventDefault();
    if (!task || !subtaskTitle.trim()) return;
    startTransition(async () => {
      const res = await saveTask(null, {
        title: subtaskTitle,
        project_id: task.project_id,
        parent_id: task.id,
        status: "todo",
        priority: task.priority as TaskPriority,
        label_ids: [],
      });
      if (!res.ok) return void toast.error(res.error);
      setSubtaskTitle("");
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{task ? "Ubah tugas" : form.parent_id !== "none" ? "Subtugas baru" : "Tugas baru"}</DialogTitle>
          <DialogDescription>
            {parent ? (
              <>
                Subtugas dari{" "}
                <button
                  type="button"
                  className="font-medium text-foreground underline-offset-2 hover:underline"
                  onClick={() => onOpenTask(parent)}
                >
                  {parent.title}
                </button>
              </>
            ) : (
              "Isi judul, lalu atur proyek, prioritas, label, dan tenggat sesuai kebutuhan."
            )}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="t-title">Judul</Label>
            <Input
              id="t-title"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              required
              maxLength={300}
              autoFocus={!task}
              placeholder="Misalnya: Revisi bab 3 tesis"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="t-desc">Catatan</Label>
            <Textarea
              id="t-desc"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              maxLength={10000}
              rows={3}
              placeholder="Detail, tautan, atau langkah kerja"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="t-project">Proyek</Label>
              <Select
                value={form.project_id}
                onValueChange={(v) => setForm((f) => ({ ...f, project_id: v, parent_id: "none" }))}
              >
                <SelectTrigger id="t-project">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Tanpa proyek</SelectItem>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      <span className="size-2 rounded-full" style={{ backgroundColor: p.color }} />
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="t-parent">Induk</Label>
              <Select value={form.parent_id} onValueChange={(v) => set("parent_id", v)} disabled={subtasks.length > 0}>
                <SelectTrigger id="t-parent">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Tugas utama</SelectItem>
                  {parentOptions.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="t-status">Status</Label>
              <Select value={form.status} onValueChange={(v) => set("status", v as TaskStatus)}>
                <SelectTrigger id="t-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TASK_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {TASK_STATUS_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="t-priority">Prioritas</Label>
              <Select value={form.priority} onValueChange={(v) => set("priority", v as TaskPriority)}>
                <SelectTrigger id="t-priority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TASK_PRIORITIES.map((p) => (
                    <SelectItem key={p} value={p}>
                      <PriorityIcon priority={p} />
                      {TASK_PRIORITY_LABELS[p]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="t-start">Mulai</Label>
              <Input
                id="t-start"
                type="date"
                value={form.start_date}
                onChange={(e) => set("start_date", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="t-due">Tenggat</Label>
              <Input id="t-due" type="date" value={form.due_date} onChange={(e) => set("due_date", e.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="t-time">Jam (WIB)</Label>
              <Input
                id="t-time"
                type="time"
                value={form.due_time}
                onChange={(e) => set("due_time", e.target.value)}
                disabled={!form.due_date}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="t-est">Estimasi (menit)</Label>
              <Input
                id="t-est"
                type="number"
                min={1}
                value={form.estimate_minutes}
                onChange={(e) => set("estimate_minutes", e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label>Label</Label>
            {labels.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Belum ada label. Buat lewat tombol &ldquo;Label&rdquo; di toolbar.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {labels.map((l) => {
                  const active = form.label_ids.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => toggleLabel(l.id)}
                      aria-pressed={active}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                        active ? "border-transparent" : "text-muted-foreground hover:bg-accent",
                      )}
                      style={active ? { backgroundColor: `${l.color}24`, color: l.color } : undefined}
                    >
                      {active ? (
                        <Check className="size-3" />
                      ) : (
                        <span className="size-2 rounded-full" style={{ backgroundColor: l.color }} />
                      )}
                      {l.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {task && !task.parent_id && (
            <div className="flex flex-col gap-2 rounded-xl border bg-muted/30 p-3">
              <div className="flex items-center justify-between">
                <Label>
                  Subtugas{" "}
                  {subtasks.length > 0 && (
                    <span className="text-muted-foreground">
                      ({subtasks.filter((s) => s.status === "done").length}/{subtasks.length})
                    </span>
                  )}
                </Label>
              </div>
              {subtasks.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {subtasks.map((s) => (
                    <li key={s.id} className="flex items-center gap-2 rounded-md px-1 py-1 hover:bg-accent/60">
                      <Checkbox
                        checked={s.status === "done"}
                        onCheckedChange={(v) => handlers.onToggleDone(s, v === true)}
                        aria-label={`Tandai ${s.title} selesai`}
                      />
                      <button
                        type="button"
                        className={cn(
                          "flex-1 truncate text-left text-sm",
                          s.status === "done" && "text-muted-foreground line-through",
                        )}
                        onClick={() => onOpenTask(s)}
                      >
                        {s.title}
                      </button>
                      <DueBadge dueAt={s.due_at} today={today} done={s.status === "done"} />
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2">
                <Input
                  value={subtaskTitle}
                  onChange={(e) => setSubtaskTitle(e.target.value)}
                  placeholder="Tambah subtugas lalu tekan Enter"
                  aria-label="Judul subtugas baru"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") addSubtask(e);
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={addSubtask}
                  disabled={!subtaskTitle.trim() || pending}
                  aria-label="Tambah subtugas"
                >
                  <Plus />
                </Button>
              </div>
            </div>
          )}

          {task && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="size-3.5" /> Waktu tercatat:{" "}
                {spentSeconds ? formatDuration(spentSeconds) : "belum ada"}
                {task.estimate_minutes ? ` dari estimasi ${formatDuration(task.estimate_minutes * 60)}` : ""}
              </span>
              <button
                type="button"
                className="flex items-center gap-1 font-medium text-primary hover:underline"
                onClick={() => {
                  handlers.onStartTimer(task);
                  onOpenChange(false);
                }}
              >
                <Play className="size-3.5" /> Mulai fokus
              </button>
            </div>
          )}

          <DialogFooter className="items-center sm:justify-between">
            {task ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                onClick={() => {
                  onOpenChange(false);
                  handlers.onDelete(task);
                }}
              >
                <Trash2 /> Hapus
              </Button>
            ) : (
              <span />
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={pending}>
                {pending && <Loader2 className="animate-spin" />}
                Simpan
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
