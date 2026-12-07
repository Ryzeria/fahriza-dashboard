"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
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
import { cn } from "@/lib/utils";
import type { Row } from "@/lib/supabase/types";
import { saveHabit } from "./actions";

const DAYS = [
  { v: 1, l: "Sen" },
  { v: 2, l: "Sel" },
  { v: 3, l: "Rab" },
  { v: 4, l: "Kam" },
  { v: 5, l: "Jum" },
  { v: 6, l: "Sab" },
  { v: 0, l: "Min" },
];

export function HabitDialog({
  open,
  onOpenChange,
  habit,
  goals,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  habit: Row<"habits"> | null;
  goals: { id: string; title: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [form, setForm] = React.useState({
    name: habit?.name ?? "",
    description: habit?.description ?? "",
    frequency: (habit?.frequency ?? "daily") as "daily" | "weekly",
    target_count: String(habit?.target_count ?? 1),
    days_of_week: habit?.days_of_week ?? [0, 1, 2, 3, 4, 5, 6],
    color: habit?.color ?? "#10b981",
    goal_id: habit?.goal_id ?? "none",
  });
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveHabit(habit?.id ?? null, { ...form, archived: habit?.archived ?? false });
      if (!res.ok) return void toast.error(res.error);
      toast.success(habit ? "Habit diperbarui" : "Habit dibuat");
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{habit ? "Ubah habit" : "Habit baru"}</DialogTitle>
          <DialogDescription>Mulai dari kebiasaan kecil yang jelas dan mudah diukur.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="h-name">Nama</Label>
            <Input
              id="h-name"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Misalnya: Membaca jurnal 30 menit"
              required
              maxLength={120}
              autoFocus
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="h-freq">Frekuensi</Label>
              <Select value={form.frequency} onValueChange={(v) => set("frequency", v as "daily" | "weekly")}>
                <SelectTrigger id="h-freq">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Harian</SelectItem>
                  <SelectItem value="weekly">Mingguan</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="h-target">{form.frequency === "daily" ? "Target per hari" : "Target per minggu"}</Label>
              <Input
                id="h-target"
                type="number"
                min={1}
                max={50}
                value={form.target_count}
                onChange={(e) => set("target_count", e.target.value)}
                required
              />
            </div>
          </div>
          {form.frequency === "daily" && (
            <div className="flex flex-col gap-2">
              <Label>Hari terjadwal</Label>
              <div className="flex flex-wrap gap-1.5">
                {DAYS.map((d) => {
                  const active = form.days_of_week.includes(d.v);
                  return (
                    <button
                      key={d.v}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        set(
                          "days_of_week",
                          active ? form.days_of_week.filter((x) => x !== d.v) : [...form.days_of_week, d.v].sort(),
                        )
                      }
                      className={cn(
                        "h-8 w-11 rounded-lg border text-xs font-medium transition-colors",
                        active ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent",
                      )}
                    >
                      {d.l}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="h-goal">Target jangka panjang</Label>
            <Select value={form.goal_id} onValueChange={(v) => set("goal_id", v)}>
              <SelectTrigger id="h-goal">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Tidak dihubungkan</SelectItem>
                {goals.map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="h-desc">Catatan</Label>
            <Textarea
              id="h-desc"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              rows={2}
              maxLength={1000}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label>Warna</Label>
            <ColorPicker value={form.color} onChange={(v) => set("color", v)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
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
