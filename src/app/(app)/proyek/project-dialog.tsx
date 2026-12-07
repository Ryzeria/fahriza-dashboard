"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import { ColorPicker } from "@/components/layout/color-picker";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { PROJECT_STATUSES, PROJECT_STATUS_LABELS, type ProjectStatus } from "@/lib/tasks/constants";
import { deleteProject, saveProject } from "./actions";
import type { GoalOption, Project } from "./types";

export function ProjectDialog({
  open,
  onOpenChange,
  project,
  goals,
  taskCount,
  onDeleted,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
  goals: GoalOption[];
  taskCount: number;
  onDeleted: () => void;
  onCreated: (id: string) => void;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = React.useTransition();
  const [form, setForm] = React.useState({
    name: project?.name ?? "",
    description: project?.description ?? "",
    color: project?.color ?? "#6366f1",
    status: (project?.status ?? "active") as ProjectStatus,
    start_date: project?.start_date ?? "",
    due_date: project?.due_date ?? "",
    goal_id: project?.goal_id ?? "none",
  });
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveProject(project?.id ?? null, {
        ...form,
        goal_id: form.goal_id === "none" ? null : form.goal_id,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(project ? "Proyek diperbarui" : "Proyek dibuat");
      if (!project && res.data) onCreated(res.data.id);
      onOpenChange(false);
      router.refresh();
    });
  };

  const remove = async () => {
    if (!project) return;
    const ok = await confirm({
      title: "Hapus proyek?",
      description: `Proyek "${project.name}"${taskCount ? ` dan ${taskCount} tugas di dalamnya` : ""} akan dihapus permanen.`,
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await deleteProject(project.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Proyek dihapus");
      onDeleted();
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{project ? "Ubah proyek" : "Proyek baru"}</DialogTitle>
          <DialogDescription>
            Proyek mengelompokkan tugas dan bisa dihubungkan ke target jangka panjang.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="p-name">Nama proyek</Label>
            <Input
              id="p-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              required
              maxLength={120}
              autoFocus
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="p-desc">Deskripsi</Label>
            <Textarea
              id="p-desc"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              maxLength={2000}
              rows={3}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label>Warna</Label>
            <ColorPicker value={form.color} onChange={(v) => set("color", v)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="p-status">Status</Label>
              <Select value={form.status} onValueChange={(v) => set("status", v as ProjectStatus)}>
                <SelectTrigger id="p-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROJECT_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {PROJECT_STATUS_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="p-goal">Target terkait</Label>
              <Select value={form.goal_id} onValueChange={(v) => set("goal_id", v)}>
                <SelectTrigger id="p-goal">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Tidak ada</SelectItem>
                  {goals.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="p-start">Tanggal mulai</Label>
              <Input
                id="p-start"
                type="date"
                value={form.start_date}
                onChange={(e) => set("start_date", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="p-due">Target selesai</Label>
              <Input id="p-due" type="date" value={form.due_date} onChange={(e) => set("due_date", e.target.value)} />
            </div>
          </div>
          <DialogFooter className="items-center sm:justify-between">
            {project ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                onClick={remove}
                disabled={pending}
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
