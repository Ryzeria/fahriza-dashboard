"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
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
import { ColorPicker } from "@/components/layout/color-picker";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { toJakartaDateString } from "@/lib/date";
import { jakartaMinutes } from "@/lib/calendar/grid";
import { deleteEvent, saveEvent } from "./actions";

export type EventRow = {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  start_at: string;
  end_at: string;
  all_day: boolean;
  color: string;
  recurrence: string | null;
  recurrence_until: string | null;
};

const hhmm = (minutes: number) =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export function EventDialog({
  open,
  onOpenChange,
  event,
  defaults,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: EventRow | null;
  defaults?: { date: string; startMin?: number; allDay?: boolean };
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = React.useTransition();
  const startMin = defaults?.startMin ?? 9 * 60;
  const [form, setForm] = React.useState(() =>
    event
      ? {
          title: event.title,
          description: event.description ?? "",
          location: event.location ?? "",
          all_day: event.all_day,
          start_date: toJakartaDateString(new Date(event.start_at)),
          start_time: hhmm(jakartaMinutes(event.start_at)),
          end_date: toJakartaDateString(new Date(event.end_at)),
          end_time: hhmm(jakartaMinutes(event.end_at)),
          color: event.color,
          recurrence: event.recurrence ?? "none",
          recurrence_until: event.recurrence_until ?? "",
        }
      : {
          title: "",
          description: "",
          location: "",
          all_day: defaults?.allDay ?? false,
          start_date: defaults?.date ?? "",
          start_time: hhmm(startMin),
          end_date: defaults?.date ?? "",
          end_time: hhmm(Math.min(startMin + 60, 23 * 60 + 59)),
          color: "#6366f1",
          recurrence: "none",
          recurrence_until: "",
        },
  );
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveEvent(event?.id ?? null, form);
      if (!res.ok) return void toast.error(res.error);
      toast.success(event ? "Acara diperbarui" : "Acara ditambahkan");
      onOpenChange(false);
      router.refresh();
    });
  };

  const remove = async () => {
    if (!event) return;
    const ok = await confirm({
      title: "Hapus acara?",
      description: event.recurrence
        ? "Seluruh seri acara berulang ini akan dihapus."
        : `"${event.title}" akan dihapus.`,
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await deleteEvent(event.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Acara dihapus");
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{event ? "Ubah acara" : "Acara baru"}</DialogTitle>
          <DialogDescription>Waktu dalam zona Asia/Jakarta (WIB).</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="ev-title">Judul</Label>
            <Input
              id="ev-title"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              required
              maxLength={200}
              autoFocus
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={form.all_day} onCheckedChange={(v) => set("all_day", v === true)} /> Sepanjang hari
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="ev-sd">Mulai</Label>
              <div className="flex gap-2">
                <Input
                  id="ev-sd"
                  type="date"
                  value={form.start_date}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      start_date: e.target.value,
                      end_date: f.end_date < e.target.value ? e.target.value : f.end_date,
                    }))
                  }
                  required
                />
                {!form.all_day && (
                  <Input
                    type="time"
                    value={form.start_time}
                    onChange={(e) => set("start_time", e.target.value)}
                    aria-label="Jam mulai"
                    className="w-32 shrink-0"
                  />
                )}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ev-ed">Selesai</Label>
              <div className="flex gap-2">
                <Input
                  id="ev-ed"
                  type="date"
                  value={form.end_date}
                  min={form.start_date}
                  onChange={(e) => set("end_date", e.target.value)}
                  required
                />
                {!form.all_day && (
                  <Input
                    type="time"
                    value={form.end_time}
                    onChange={(e) => set("end_time", e.target.value)}
                    aria-label="Jam selesai"
                    className="w-32 shrink-0"
                  />
                )}
              </div>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="ev-rec">Berulang</Label>
              <Select value={form.recurrence} onValueChange={(v) => set("recurrence", v)}>
                <SelectTrigger id="ev-rec">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Tidak berulang</SelectItem>
                  <SelectItem value="daily">Setiap hari</SelectItem>
                  <SelectItem value="weekly">Setiap minggu</SelectItem>
                  <SelectItem value="monthly">Setiap bulan</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.recurrence !== "none" && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="ev-until">Berulang sampai</Label>
                <Input
                  id="ev-until"
                  type="date"
                  value={form.recurrence_until}
                  min={form.start_date}
                  onChange={(e) => set("recurrence_until", e.target.value)}
                />
              </div>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ev-loc">Lokasi</Label>
            <Input
              id="ev-loc"
              value={form.location}
              onChange={(e) => set("location", e.target.value)}
              maxLength={300}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ev-desc">Catatan</Label>
            <Textarea
              id="ev-desc"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              rows={2}
              maxLength={5000}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label>Warna</Label>
            <ColorPicker value={form.color} onChange={(v) => set("color", v)} />
          </div>
          <DialogFooter className="items-center sm:justify-between">
            {event ? (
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
