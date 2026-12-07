"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  Check,
  Flame,
  Minus,
  MoreHorizontal,
  Pencil,
  Plus,
  Repeat,
  Target,
  Trash2,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { StatTile } from "@/components/dashboard/stat-tile";
import { Heatmap } from "@/components/dashboard/heatmap";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { addDays, dayOfWeek, formatDate } from "@/lib/date";
import { formatPercent } from "@/lib/format";
import { startOfWeek } from "@/lib/calendar/grid";
import { bestStreak, consistency, currentStreak, heatmap, isScheduled, type LogMap } from "@/lib/habits/stats";
import type { Row } from "@/lib/supabase/types";
import { deleteHabit, setArchived, setHabitLog } from "./actions";
import { HabitDialog } from "./habit-dialog";

type Habit = Row<"habits">;
type Log = { habit_id: string; log_date: string; count: number };

const DAY_LETTER = ["M", "S", "S", "R", "K", "J", "S"];

export function HabitsClient({
  today,
  habits,
  logs,
  goals,
  weekStartsOn,
  initialHabitId,
}: {
  today: string;
  habits: Habit[];
  logs: Log[];
  goals: { id: string; title: string }[];
  weekStartsOn: number;
  initialHabitId: string | null;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [, startTransition] = React.useTransition();
  const [optimisticLogs, applyLog] = React.useOptimistic(logs, (state: Log[], change: Log) => {
    const rest = state.filter((l) => !(l.habit_id === change.habit_id && l.log_date === change.log_date));
    return change.count > 0 ? [...rest, change] : rest;
  });
  const [dialog, setDialog] = React.useState<{ key: number; habit: Habit | null } | null>(null);
  const [showArchived, setShowArchived] = React.useState(false);
  const [selectedId, setSelectedId] = React.useState<string | null>(initialHabitId);

  const logMaps = React.useMemo(() => {
    const maps = new Map<string, LogMap>();
    for (const l of optimisticLogs) {
      if (!maps.has(l.habit_id)) maps.set(l.habit_id, new Map());
      maps.get(l.habit_id)!.set(l.log_date, l.count);
    }
    return maps;
  }, [optimisticLogs]);

  const active = habits.filter((h) => !h.archived);
  const archived = habits.filter((h) => h.archived);
  const list = showArchived ? archived : active;
  const mapFor = (id: string) => logMaps.get(id) ?? new Map<string, number>();

  const scheduledToday = active.filter((h) => isScheduled(h, today));
  const doneToday = scheduledToday.filter((h) => {
    if (h.frequency === "weekly") {
      const ws = startOfWeek(today, weekStartsOn);
      let total = 0;
      for (let i = 0; i < 7; i++) total += mapFor(h.id).get(addDays(ws, i)) ?? 0;
      return total >= h.target_count;
    }
    return (mapFor(h.id).get(today) ?? 0) >= h.target_count;
  }).length;
  const consistencies = active
    .map((h) => consistency(h, mapFor(h.id), today, 30, weekStartsOn))
    .filter((c): c is number => c !== null);
  const avgConsistency = consistencies.length ? consistencies.reduce((a, b) => a + b, 0) / consistencies.length : null;
  const longest = Math.max(0, ...active.map((h) => bestStreak(h, mapFor(h.id), today, weekStartsOn)));
  const overall = heatmap(
    active.map((h) => ({ habit: h, logs: mapFor(h.id) })),
    today,
    weekStartsOn,
  );

  const setCount = (habit: Habit, date: string, count: number) => {
    startTransition(async () => {
      applyLog({ habit_id: habit.id, log_date: date, count });
      const res = await setHabitLog({ habit_id: habit.id, log_date: date, count });
      if (!res.ok) toast.error(res.error);
      router.refresh();
    });
  };

  const remove = async (habit: Habit) => {
    const ok = await confirm({
      title: "Hapus habit?",
      description: `"${habit.name}" beserta seluruh riwayatnya akan dihapus permanen.`,
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await deleteHabit(habit.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Habit dihapus");
      setSelectedId(null);
      router.refresh();
    });
  };

  const archive = (habit: Habit, value: boolean) =>
    startTransition(async () => {
      const res = await setArchived(habit.id, value);
      if (!res.ok) return void toast.error(res.error);
      toast.success(value ? "Habit diarsipkan" : "Habit diaktifkan lagi");
      router.refresh();
    });

  const selected = habits.find((h) => h.id === selectedId) ?? null;
  const last14 = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Habit Tracker"
        description="Bangun kebiasaan harian dan mingguan, pantau streak, heatmap setahun, dan konsistensi."
        actions={
          <>
            {(archived.length > 0 || showArchived) && (
              <Button variant="outline" onClick={() => setShowArchived((v) => !v)}>
                {showArchived ? <Repeat /> : <Archive />} {showArchived ? "Habit aktif" : `Arsip (${archived.length})`}
              </Button>
            )}
            <Button onClick={() => setDialog({ key: Date.now(), habit: null })}>
              <Plus /> Habit baru
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile
          label="Selesai hari ini"
          value={scheduledToday.length ? `${doneToday}/${scheduledToday.length}` : "-"}
          hint={
            scheduledToday.length
              ? `${Math.round((doneToday / scheduledToday.length) * 100)}% dari jadwal hari ini`
              : "Tidak ada jadwal"
          }
          icon={Check}
          tone={scheduledToday.length && doneToday === scheduledToday.length ? "success" : "default"}
        />
        <StatTile label="Habit aktif" value={active.length} hint={`${archived.length} diarsipkan`} icon={Repeat} />
        <StatTile
          label="Konsistensi 30 hari"
          value={avgConsistency === null ? "-" : formatPercent(avgConsistency)}
          hint="Rata-rata semua habit aktif"
          icon={Target}
          tone="info"
        />
        <StatTile
          label="Streak terpanjang"
          value={`${longest} ${longest ? "kali" : ""}`}
          hint="Rekor dari semua habit"
          icon={Trophy}
          tone="warning"
        />
      </div>

      {active.length > 0 && !showArchived && (
        <Card>
          <CardHeader>
            <CardTitle>Heatmap setahun</CardTitle>
            <CardDescription>
              Warna lebih pekat berarti lebih banyak habit terjadwal yang tercapai pada hari itu.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Heatmap weeks={overall} />
          </CardContent>
        </Card>
      )}

      {list.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title={showArchived ? "Arsip kosong" : "Belum ada habit"}
          description={
            showArchived
              ? "Habit yang diarsipkan akan tampil di sini."
              : "Tambahkan habit pertama, misalnya membaca jurnal 30 menit atau olahraga 3 kali seminggu."
          }
          action={
            !showArchived && (
              <Button onClick={() => setDialog({ key: Date.now(), habit: null })}>
                <Plus /> Tambah habit
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {list.map((h) => {
            const logsMap = mapFor(h.id);
            const streak = currentStreak(h, logsMap, today, weekStartsOn);
            const cons = consistency(h, logsMap, today, 30, weekStartsOn);
            const todayCount = logsMap.get(today) ?? 0;
            const weekStart = startOfWeek(today, weekStartsOn);
            const weekCount = Array.from({ length: 7 }, (_, i) => logsMap.get(addDays(weekStart, i)) ?? 0).reduce(
              (a, b) => a + b,
              0,
            );
            const progress = h.frequency === "weekly" ? weekCount : todayCount;
            const done = progress >= h.target_count;
            const scheduled = isScheduled(h, today);
            return (
              <div
                key={h.id}
                className={cn(
                  "flex animate-fade-in flex-col gap-4 rounded-2xl border bg-card p-4 shadow-card transition-shadow hover:shadow-card-hover",
                  selectedId === h.id && "ring-2 ring-primary/40",
                )}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    disabled={h.archived || (!scheduled && h.frequency === "daily")}
                    onClick={() =>
                      setCount(h, today, h.target_count > 1 ? Math.min(todayCount + 1, 100) : done ? 0 : 1)
                    }
                    className={cn(
                      "grid size-11 shrink-0 place-items-center rounded-xl border-2 transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-40",
                      done ? "border-transparent text-white" : "hover:bg-accent",
                    )}
                    style={done ? { backgroundColor: h.color } : { borderColor: `${h.color}80` }}
                    aria-label={
                      done ? `${h.name} selesai, klik untuk membatalkan` : `Tandai ${h.name} dilakukan hari ini`
                    }
                  >
                    {done ? (
                      <Check className="size-5" strokeWidth={3} />
                    ) : h.target_count > 1 ? (
                      <Plus className="size-5" style={{ color: h.color }} />
                    ) : null}
                  </button>
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 flex-col items-start gap-1 text-left"
                    onClick={() => setSelectedId(h.id === selectedId ? null : h.id)}
                  >
                    <span className="truncate font-semibold">{h.name}</span>
                    <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>
                        {h.frequency === "weekly"
                          ? `${weekCount}/${h.target_count} minggu ini`
                          : h.target_count > 1
                            ? `${todayCount}/${h.target_count} hari ini`
                            : scheduled
                              ? "Harian"
                              : "Tidak terjadwal hari ini"}
                      </span>
                      {h.frequency === "daily" && h.days_of_week.length < 7 && (
                        <span>
                          {h.days_of_week.map((d) => ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"][d]).join(", ")}
                        </span>
                      )}
                    </span>
                  </button>
                  <div className="flex items-center gap-1">
                    {h.target_count > 1 && todayCount > 0 && !h.archived && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setCount(h, today, todayCount - 1)}
                        aria-label="Kurangi satu"
                      >
                        <Minus />
                      </Button>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label={`Menu habit ${h.name}`}>
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => setDialog({ key: Date.now(), habit: h })}>
                          <Pencil /> Ubah
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => archive(h, !h.archived)}>
                          {h.archived ? <ArchiveRestore /> : <Archive />} {h.archived ? "Aktifkan lagi" : "Arsipkan"}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => remove(h)}>
                          <Trash2 /> Hapus
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex gap-1">
                    {last14.map((d) => {
                      const c = logsMap.get(d) ?? 0;
                      const sched = isScheduled(h, d);
                      const hit = c >= h.target_count || (h.frequency === "weekly" && c > 0);
                      return (
                        <button
                          key={d}
                          type="button"
                          disabled={h.archived}
                          onClick={() => setCount(h, d, hit ? 0 : h.frequency === "weekly" ? 1 : h.target_count)}
                          title={`${formatDate(d, { weekday: "long", day: "numeric", month: "short" })}: ${c}x`}
                          className={cn(
                            "flex h-8 w-[18px] flex-col items-center justify-end gap-0.5 rounded-md text-[9px] text-muted-foreground transition-colors sm:w-5",
                            d === today && "font-bold text-foreground",
                          )}
                        >
                          <span
                            className={cn(
                              "size-3.5 rounded-[4px] sm:size-4",
                              !hit && (sched ? "bg-muted" : "bg-muted/40"),
                            )}
                            style={
                              hit
                                ? { backgroundColor: h.color }
                                : c > 0
                                  ? { backgroundColor: `${h.color}66` }
                                  : undefined
                            }
                          />
                          {DAY_LETTER[dayOfWeek(d)]}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex shrink-0 items-center gap-3 text-xs">
                    <span className="flex items-center gap-1 font-semibold" title="Streak saat ini">
                      <Flame className={cn("size-4", streak ? "text-orange-500" : "text-muted-foreground")} />
                      {streak}
                    </span>
                    <Badge variant="soft">{cons === null ? "-" : formatPercent(cons)}</Badge>
                  </div>
                </div>

                {selectedId === h.id && (
                  <div className="flex flex-col gap-3 border-t pt-3">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-muted/50 p-2">
                        <p className="text-[11px] text-muted-foreground">Streak</p>
                        <p className="tabular font-semibold">{streak}</p>
                      </div>
                      <div className="rounded-lg bg-muted/50 p-2">
                        <p className="text-[11px] text-muted-foreground">Terbaik</p>
                        <p className="tabular font-semibold">{bestStreak(h, logsMap, today, weekStartsOn)}</p>
                      </div>
                      <div className="rounded-lg bg-muted/50 p-2">
                        <p className="text-[11px] text-muted-foreground">Konsistensi 90 hari</p>
                        <p className="tabular font-semibold">
                          {(() => {
                            const c90 = consistency(h, logsMap, today, 90, weekStartsOn);
                            return c90 === null ? "-" : formatPercent(c90);
                          })()}
                        </p>
                      </div>
                    </div>
                    <Heatmap weeks={heatmap([{ habit: h, logs: logsMap }], today, weekStartsOn)} color={h.color} />
                    {h.description && <p className="text-sm text-muted-foreground">{h.description}</p>}
                    {h.goal_id && (
                      <p className="text-xs text-muted-foreground">
                        Terhubung ke target:{" "}
                        <span className="font-medium text-foreground">
                          {goals.find((g) => g.id === h.goal_id)?.title ?? "-"}
                        </span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {selected === null && list.length > 0 && (
        <p className="text-center text-xs text-muted-foreground">
          Klik nama habit untuk melihat heatmap dan statistiknya. Klik kotak tanggal untuk mencatat hari yang terlewat.
        </p>
      )}

      {dialog && (
        <HabitDialog
          key={dialog.key}
          open
          onOpenChange={(open) => !open && setDialog(null)}
          habit={dialog.habit}
          goals={goals}
        />
      )}
    </div>
  );
}
