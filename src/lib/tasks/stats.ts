import { addDays, toJakartaDateString } from "@/lib/date";

type TaskLike = { status: string; completed_at: string | null; due_at: string | null; created_at: string };
type EntryLike = { started_at: string; duration_seconds: number | null; project_id: string | null };

/** Deret harian [hari-n+1 .. hari ini]. */
export function dayRange(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
}

/** Jumlah tugas selesai per hari (WIB) untuk n hari terakhir. */
export function completedPerDay(tasks: TaskLike[], today: string, n = 14) {
  const days = dayRange(today, n);
  const counts = new Map(days.map((d) => [d, 0]));
  for (const t of tasks) {
    if (t.status !== "done" || !t.completed_at) continue;
    const d = toJakartaDateString(new Date(t.completed_at));
    if (counts.has(d)) counts.set(d, (counts.get(d) ?? 0) + 1);
  }
  return days.map((date) => ({ date, value: counts.get(date) ?? 0 }));
}

/** Menit fokus per hari (WIB) untuk n hari terakhir. */
export function focusMinutesPerDay(entries: EntryLike[], today: string, n = 14) {
  const days = dayRange(today, n);
  const totals = new Map(days.map((d) => [d, 0]));
  for (const e of entries) {
    if (!e.duration_seconds) continue;
    const d = toJakartaDateString(new Date(e.started_at));
    if (totals.has(d)) totals.set(d, (totals.get(d) ?? 0) + e.duration_seconds / 60);
  }
  return days.map((date) => ({ date, value: Math.round(totals.get(date) ?? 0) }));
}

/** Total menit fokus per proyek. */
export function focusByProject(entries: EntryLike[]) {
  const totals = new Map<string | null, number>();
  for (const e of entries) {
    if (!e.duration_seconds) continue;
    totals.set(e.project_id, (totals.get(e.project_id) ?? 0) + e.duration_seconds / 60);
  }
  return [...totals.entries()]
    .map(([projectId, minutes]) => ({ projectId, minutes: Math.round(minutes) }))
    .sort((a, b) => b.minutes - a.minutes);
}

/** Ringkasan produktivitas: tingkat penyelesaian, tepat waktu, terlambat. */
export function productivitySummary(tasks: TaskLike[], now: Date) {
  const active = tasks.filter((t) => t.status !== "cancelled");
  const done = active.filter((t) => t.status === "done");
  const overdue = active.filter((t) => t.status !== "done" && t.due_at && new Date(t.due_at) < now);
  const withDue = done.filter((t) => t.due_at && t.completed_at);
  const onTime = withDue.filter((t) => new Date(t.completed_at!) <= new Date(t.due_at!));
  return {
    total: active.length,
    done: done.length,
    open: active.length - done.length,
    overdue: overdue.length,
    completionRate: active.length ? done.length / active.length : 0,
    onTimeRate: withDue.length ? onTime.length / withDue.length : null,
  };
}

/** Jumlah hari berturut-turut (sampai hari ini atau kemarin) dengan minimal satu tugas selesai. */
export function completionStreak(perDay: { date: string; value: number }[]): number {
  let streak = 0;
  for (let i = perDay.length - 1; i >= 0; i--) {
    if (perDay[i].value > 0) streak++;
    else if (i === perDay.length - 1)
      continue; // hari ini belum ada, lihat kemarin
    else break;
  }
  return streak;
}
