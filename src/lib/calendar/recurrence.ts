import { addDays, diffDays, toJakartaDateString } from "@/lib/date";

export type Recurrence = "daily" | "weekly" | "monthly" | null;

export type RecurringEvent = {
  start_at: string;
  end_at: string;
  recurrence: Recurrence | string | null;
  recurrence_until: string | null;
};

export type Occurrence = { start: string; end: string; date: string; index: number };

const MS_DAY = 86_400_000;

/**
 * Mengembangkan acara (berulang atau tidak) menjadi kemunculan yang beririsan
 * dengan rentang tanggal WIB [rangeStart, rangeEnd]. Pengulangan bulanan memakai
 * tanggal yang sama dan melewati bulan yang tidak memiliki tanggal itu.
 */
export function expandOccurrences(
  event: RecurringEvent,
  rangeStart: string,
  rangeEnd: string,
  limit = 500,
): Occurrence[] {
  const startMs = Date.parse(event.start_at);
  const duration = Math.max(0, Date.parse(event.end_at) - startMs);
  const firstDate = toJakartaDateString(new Date(startMs));
  const out: Occurrence[] = [];

  const push = (offsetMs: number, index: number) => {
    const s = new Date(startMs + offsetMs);
    const e = new Date(startMs + offsetMs + duration);
    const sDate = toJakartaDateString(s);
    const eDate = toJakartaDateString(new Date(e.getTime() - (duration > 0 ? 1 : 0)));
    if (eDate < rangeStart || sDate > rangeEnd) return;
    out.push({ start: s.toISOString(), end: e.toISOString(), date: sDate, index });
  };

  const rec = event.recurrence;
  if (!rec) {
    push(0, 0);
    return out;
  }

  const until = event.recurrence_until && event.recurrence_until < rangeEnd ? event.recurrence_until : rangeEnd;
  if (until < firstDate) return out;

  if (rec === "daily" || rec === "weekly") {
    const step = rec === "daily" ? 1 : 7;
    // Lompat langsung mendekati awal rentang.
    const spanDays = Math.ceil(duration / MS_DAY);
    const skip = Math.max(0, Math.floor((diffDays(firstDate, rangeStart) - spanDays) / step));
    for (let i = skip; out.length < limit; i++) {
      const date = addDays(firstDate, i * step);
      if (date > until) break;
      push(i * step * MS_DAY, i);
    }
    return out;
  }

  if (rec === "monthly") {
    const [y, m, d] = firstDate.split("-").map(Number);
    for (let i = 0; out.length < limit && i < 1200; i++) {
      const target = new Date(Date.UTC(y, m - 1 + i, d));
      if (target.getUTCDate() !== d) continue; // bulan tanpa tanggal ini
      const date = target.toISOString().slice(0, 10);
      if (date > until) break;
      push(diffDays(firstDate, date) * MS_DAY, i);
    }
    return out;
  }

  push(0, 0);
  return out;
}
