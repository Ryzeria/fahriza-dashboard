"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlarmClock, CheckCircle2, CircleDot, Flame, Loader2, Plus, Timer, Trash2, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { StatTile } from "@/components/dashboard/stat-tile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { formatDate, formatTime } from "@/lib/date";
import { formatPercent } from "@/lib/format";
import { formatDuration } from "@/lib/tasks/dates";
import {
  completedPerDay,
  completionStreak,
  focusByProject,
  focusMinutesPerDay,
  productivitySummary,
} from "@/lib/tasks/stats";
import { addManualEntry, deleteTimeEntry } from "./actions";
import type { Project, Task, TimeEntry } from "./types";

function ChartTooltip({
  active,
  payload,
  label,
  unit,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
  unit: string;
}) {
  if (!active || !payload?.length || !label) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-medium">{formatDate(label, { weekday: "long", day: "numeric", month: "short" })}</p>
      <p className="text-muted-foreground">
        {payload[0].value} {unit}
      </p>
    </div>
  );
}

function MiniBarChart({ data, unit, color }: { data: { date: string; value: number }[]; unit: string; color: string }) {
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            tickFormatter={(d: string) => String(Number(d.slice(8)))}
            interval="preserveStartEnd"
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          />
          <Tooltip cursor={{ fill: "var(--accent)", opacity: 0.5 }} content={<ChartTooltip unit={unit} />} />
          <Bar dataKey="value" fill={color} radius={[6, 6, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StatsView({
  tasks,
  entries,
  projects,
  allTasks,
  today,
}: {
  tasks: Task[];
  entries: TimeEntry[];
  projects: Map<string, Project>;
  allTasks: Task[];
  today: string;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = React.useTransition();
  const [manual, setManual] = React.useState({ task_id: "none", date: today, minutes: "30", note: "" });

  const [now] = React.useState(() => new Date(`${today}T12:00:00+07:00`));
  const summary = productivitySummary(tasks, now);
  const completed = completedPerDay(tasks, today, 14);
  const focus = focusMinutesPerDay(entries, today, 14);
  const byProject = focusByProject(entries);
  const streak = completionStreak(completed);
  const focusWeek = focus.slice(-7).reduce((a, b) => a + b.value, 0);
  const maxProject = Math.max(1, ...byProject.map((p) => p.minutes));
  const finished = entries.filter((e) => e.ended_at).slice(0, 12);
  const taskTitle = new Map(allTasks.map((t) => [t.id, t.title]));
  const openTasks = allTasks.filter((t) => t.status !== "done" && t.status !== "cancelled");

  const addEntry = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await addManualEntry({ ...manual, task_id: manual.task_id === "none" ? null : manual.task_id });
      if (!res.ok) return void toast.error(res.error);
      toast.success("Waktu dicatat");
      setManual((m) => ({ ...m, note: "" }));
      router.refresh();
    });
  };

  const removeEntry = async (id: string) => {
    if (!(await confirm({ title: "Hapus catatan waktu ini?" }))) return;
    startTransition(async () => {
      const res = await deleteTimeEntry(id);
      if (!res.ok) return void toast.error(res.error);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile
          label="Tugas selesai"
          value={`${summary.done}/${summary.total}`}
          hint={`${formatPercent(summary.completionRate)} tingkat penyelesaian`}
          icon={CheckCircle2}
          tone="success"
        />
        <StatTile
          label="Masih terbuka"
          value={summary.open}
          hint={summary.overdue ? `${summary.overdue} terlambat` : "Tidak ada yang terlambat"}
          icon={CircleDot}
          tone={summary.overdue ? "destructive" : "default"}
        />
        <StatTile
          label="Tepat waktu"
          value={summary.onTimeRate === null ? "-" : formatPercent(summary.onTimeRate)}
          hint="Dari tugas selesai yang punya tenggat"
          icon={AlarmClock}
          tone="info"
        />
        <StatTile
          label="Fokus 7 hari"
          value={formatDuration(focusWeek * 60)}
          hint={`Streak selesai: ${streak} hari`}
          icon={Flame}
          tone="warning"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="size-4 text-muted-foreground" /> Tugas selesai per hari
            </CardTitle>
            <CardDescription>14 hari terakhir</CardDescription>
          </CardHeader>
          <CardContent>
            <MiniBarChart data={completed} unit="tugas" color="var(--chart-2)" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Timer className="size-4 text-muted-foreground" /> Menit fokus per hari
            </CardTitle>
            <CardDescription>Dari timer, pomodoro, dan catatan manual</CardDescription>
          </CardHeader>
          <CardContent>
            <MiniBarChart data={focus} unit="menit" color="var(--chart-1)" />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Waktu fokus per proyek</CardTitle>
            <CardDescription>60 hari terakhir</CardDescription>
          </CardHeader>
          <CardContent>
            {byProject.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada waktu tercatat. Mulai timer dari panel Fokus.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {byProject.map((p) => {
                  const proj = p.projectId ? projects.get(p.projectId) : null;
                  return (
                    <li key={p.projectId ?? "none"} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2">
                          <span
                            className="size-2.5 rounded-full"
                            style={{ backgroundColor: proj?.color ?? "#94a3b8" }}
                          />
                          {proj?.name ?? "Tanpa proyek"}
                        </span>
                        <span className="tabular text-muted-foreground">{formatDuration(p.minutes * 60)}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${(p.minutes / maxProject) * 100}%`,
                            backgroundColor: proj?.color ?? "#94a3b8",
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Catatan waktu</CardTitle>
            <CardDescription>Tambahkan waktu yang lupa dicatat atau hapus sesi yang keliru.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <form onSubmit={addEntry} className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
              <Select value={manual.task_id} onValueChange={(v) => setManual((m) => ({ ...m, task_id: v }))}>
                <SelectTrigger aria-label="Tugas">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Tanpa tugas</SelectItem>
                  {openTasks.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                type="date"
                value={manual.date}
                max={today}
                onChange={(e) => setManual((m) => ({ ...m, date: e.target.value }))}
                aria-label="Tanggal"
                className="sm:w-40"
              />
              <Input
                type="number"
                min={1}
                max={1440}
                value={manual.minutes}
                onChange={(e) => setManual((m) => ({ ...m, minutes: e.target.value }))}
                aria-label="Durasi (menit)"
                className="sm:w-24"
              />
              <Button type="submit" disabled={pending}>
                {pending ? <Loader2 className="animate-spin" /> : <Plus />} Catat
              </Button>
            </form>
            {finished.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada sesi.</p>
            ) : (
              <ul className="flex flex-col divide-y">
                {finished.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 py-2 text-sm">
                    <span className="tabular w-24 shrink-0 text-xs text-muted-foreground">
                      {formatDate(e.started_at, { day: "numeric", month: "short" })}{" "}
                      {e.kind !== "manual" && formatTime(e.started_at)}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {e.task_id ? (taskTitle.get(e.task_id) ?? "Tugas terhapus") : (e.note ?? "Fokus umum")}
                    </span>
                    <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                      {e.kind === "pomodoro" ? "Pomodoro" : e.kind === "manual" ? "Manual" : "Timer"}
                    </span>
                    <span className="tabular w-16 text-right font-medium">
                      {formatDuration(e.duration_seconds ?? 0)}
                    </span>
                    <Button variant="ghost" size="icon-sm" onClick={() => removeEntry(e.id)} aria-label="Hapus sesi">
                      <Trash2 className="text-muted-foreground" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
