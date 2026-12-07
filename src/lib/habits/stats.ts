import { addDays, dayOfWeek, diffDays } from "@/lib/date";
import { startOfWeek } from "@/lib/calendar/grid";

export type HabitLike = {
  frequency: string; // "daily" | "weekly"
  target_count: number;
  days_of_week: number[];
  created_at: string;
};

/** Peta tanggal -> hitungan log untuk satu habit. */
export type LogMap = Map<string, number>;

export function isScheduled(habit: HabitLike, date: string): boolean {
  if (habit.frequency === "weekly") return true;
  return habit.days_of_week.includes(dayOfWeek(date));
}

function weekTotal(logs: LogMap, weekStart: string): number {
  let total = 0;
  for (let i = 0; i < 7; i++) total += logs.get(addDays(weekStart, i)) ?? 0;
  return total;
}

/**
 * Streak saat ini. Harian: hari terjadwal berturut-turut yang memenuhi target;
 * hari ini yang belum selesai tidak memutus streak. Mingguan: minggu berturut-turut.
 */
export function currentStreak(habit: HabitLike, logs: LogMap, today: string, weekStartsOn = 1): number {
  if (habit.frequency === "weekly") {
    let week = startOfWeek(today, weekStartsOn);
    let streak = 0;
    if (weekTotal(logs, week) >= habit.target_count) streak++;
    week = addDays(week, -7);
    for (let i = 0; i < 520; i++) {
      if (weekTotal(logs, week) >= habit.target_count) streak++;
      else break;
      week = addDays(week, -7);
    }
    return streak;
  }
  if (!habit.days_of_week.length) return 0;
  let streak = 0;
  let date = today;
  for (let i = 0; i < 3660; i++) {
    if (isScheduled(habit, date)) {
      const done = (logs.get(date) ?? 0) >= habit.target_count;
      if (done) streak++;
      else if (date !== today) break;
    }
    date = addDays(date, -1);
  }
  return streak;
}

/** Streak terpanjang sepanjang riwayat log. */
export function bestStreak(habit: HabitLike, logs: LogMap, today: string, weekStartsOn = 1): number {
  const dates = [...logs.keys()].filter((d) => (logs.get(d) ?? 0) > 0).sort();
  if (!dates.length) return 0;
  let best = 0;
  let run = 0;
  if (habit.frequency === "weekly") {
    let week = startOfWeek(dates[0], weekStartsOn);
    const last = startOfWeek(today, weekStartsOn);
    while (week <= last) {
      if (weekTotal(logs, week) >= habit.target_count) best = Math.max(best, ++run);
      else run = 0;
      week = addDays(week, 7);
    }
    return best;
  }
  for (let date = dates[0]; date <= today; date = addDays(date, 1)) {
    if (!isScheduled(habit, date)) continue;
    if ((logs.get(date) ?? 0) >= habit.target_count) best = Math.max(best, ++run);
    else if (date !== today) run = 0;
  }
  return best;
}

/**
 * Konsistensi pada n hari terakhir (dibatasi sejak habit dibuat):
 * harian = hari terjadwal yang tercapai / hari terjadwal; mingguan = minggu tercapai / minggu.
 */
export function consistency(habit: HabitLike, logs: LogMap, today: string, days = 30, weekStartsOn = 1): number | null {
  const created = habit.created_at.slice(0, 10);
  const from = diffDays(created, today) < days - 1 ? created : addDays(today, -(days - 1));
  if (habit.frequency === "weekly") {
    let week = startOfWeek(from, weekStartsOn);
    let total = 0;
    let met = 0;
    const current = startOfWeek(today, weekStartsOn);
    while (week <= current) {
      const value = weekTotal(logs, week);
      // Minggu berjalan dihitung hanya jika sudah tercapai.
      if (week < current || value >= habit.target_count) {
        total++;
        if (value >= habit.target_count) met++;
      }
      week = addDays(week, 7);
    }
    return total ? met / total : null;
  }
  let scheduled = 0;
  let met = 0;
  for (let date = from; date <= today; date = addDays(date, 1)) {
    if (!isScheduled(habit, date)) continue;
    const done = (logs.get(date) ?? 0) >= habit.target_count;
    if (date === today && !done) continue; // hari ini belum berakhir
    scheduled++;
    if (done) met++;
  }
  return scheduled ? met / scheduled : null;
}

/** Data heatmap: 53 kolom minggu x 7 hari, berakhir di minggu ini. Nilai 0..1 (rasio terhadap target). */
export function heatmap(
  habits: { habit: HabitLike; logs: LogMap }[],
  today: string,
  weekStartsOn = 1,
): { date: string; value: number; count: number; scheduled: number }[][] {
  const lastWeek = startOfWeek(today, weekStartsOn);
  const firstWeek = addDays(lastWeek, -52 * 7);
  const weeks: { date: string; value: number; count: number; scheduled: number }[][] = [];
  for (let w = 0; w < 53; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const date = addDays(firstWeek, w * 7 + d);
      let scheduled = 0;
      let achieved = 0;
      let count = 0;
      for (const { habit, logs } of habits) {
        const c = logs.get(date) ?? 0;
        count += c;
        if (habit.frequency === "daily" && isScheduled(habit, date)) {
          scheduled++;
          achieved += Math.min(1, c / habit.target_count);
        } else if (habit.frequency === "weekly" && c > 0) {
          scheduled++;
          achieved += Math.min(1, c / habit.target_count);
        }
      }
      col.push({ date, count, scheduled, value: date > today ? -1 : scheduled ? achieved / scheduled : 0 });
    }
    weeks.push(col);
  }
  return weeks;
}
