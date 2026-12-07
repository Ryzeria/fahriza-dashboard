import { addDays, diffDays } from "@/lib/date";

export type TimelineInput = {
  id: string;
  start: string | null; // YYYY-MM-DD
  end: string | null; // YYYY-MM-DD
};

export type TimelineBar = {
  id: string;
  offset: number; // indeks hari mulai dalam rentang
  span: number; // jumlah hari (minimal 1)
  startsBefore: boolean;
  endsAfter: boolean;
  milestone: boolean; // hanya punya satu tanggal
};

/**
 * Menentukan rentang tampilan timeline (Gantt) dan posisi setiap batang.
 * Rentang mencakup semua tanggal item dengan sedikit ruang, dibatasi maxDays.
 */
export function buildTimeline(
  items: TimelineInput[],
  today: string,
  options: { padding?: number; minDays?: number; maxDays?: number } = {},
) {
  const { padding = 3, minDays = 28, maxDays = 120 } = options;
  const dates = items.flatMap((i) => [i.start, i.end]).filter((d): d is string => Boolean(d));
  let rangeStart = dates.length ? dates.reduce((a, b) => (a < b ? a : b)) : today;
  let rangeEnd = dates.length ? dates.reduce((a, b) => (a > b ? a : b)) : today;
  if (today < rangeStart) rangeStart = today;
  if (today > rangeEnd) rangeEnd = today;
  rangeStart = addDays(rangeStart, -padding);
  rangeEnd = addDays(rangeEnd, padding);

  let total = diffDays(rangeStart, rangeEnd) + 1;
  if (total < minDays) {
    rangeEnd = addDays(rangeStart, minDays - 1);
    total = minDays;
  }
  if (total > maxDays) {
    // Pusatkan di sekitar hari ini agar tetap terbaca.
    rangeStart = addDays(today, -Math.floor(maxDays / 4));
    rangeEnd = addDays(rangeStart, maxDays - 1);
    total = maxDays;
  }

  const days = Array.from({ length: total }, (_, i) => addDays(rangeStart, i));

  const bars: TimelineBar[] = items
    .filter((i) => i.start || i.end)
    .map((i) => {
      const s = i.start ?? i.end!;
      const e = i.end ?? i.start!;
      const start = s <= e ? s : e;
      const end = s <= e ? e : s;
      const rawOffset = diffDays(rangeStart, start);
      const rawEnd = diffDays(rangeStart, end);
      const offset = Math.max(0, rawOffset);
      const last = Math.min(total - 1, rawEnd);
      return {
        id: i.id,
        offset,
        span: Math.max(1, last - offset + 1),
        startsBefore: rawOffset < 0,
        endsAfter: rawEnd > total - 1,
        milestone: !i.start || !i.end,
      };
    })
    .filter((b) => b.offset < total && b.offset + b.span > 0);

  return { rangeStart, rangeEnd, days, todayIndex: diffDays(rangeStart, today), bars };
}
