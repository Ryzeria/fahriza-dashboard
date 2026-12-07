import { addDays, dayOfWeek, toJakartaDateString } from "@/lib/date";

export type CalendarView = "month" | "week" | "day";

/** Tanggal awal minggu (sesuai weekStartsOn) yang memuat tanggal tertentu. */
export function startOfWeek(date: string, weekStartsOn = 1): string {
  const dow = dayOfWeek(date);
  const diff = (dow - weekStartsOn + 7) % 7;
  return addDays(date, -diff);
}

/** 7 tanggal dalam minggu yang memuat `date`. */
export function weekDays(date: string, weekStartsOn = 1): string[] {
  const start = startOfWeek(date, weekStartsOn);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** Grid bulan 6 x 7 (42 tanggal) untuk bulan yang memuat `date`. */
export function monthGrid(date: string, weekStartsOn = 1): string[] {
  const first = `${date.slice(0, 7)}-01`;
  const start = startOfWeek(first, weekStartsOn);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

/** Rentang [awal, akhir] (inklusif) yang ditampilkan untuk tampilan tertentu. */
export function viewRange(view: CalendarView, date: string, weekStartsOn = 1): { start: string; end: string } {
  if (view === "day") return { start: date, end: date };
  if (view === "week") {
    const days = weekDays(date, weekStartsOn);
    return { start: days[0], end: days[6] };
  }
  const grid = monthGrid(date, weekStartsOn);
  return { start: grid[0], end: grid[41] };
}

/** Tanggal acuan berikutnya/sebelumnya saat menekan tombol navigasi. */
export function shiftDate(view: CalendarView, date: string, direction: 1 | -1): string {
  if (view === "day") return addDays(date, direction);
  if (view === "week") return addDays(date, 7 * direction);
  const [y, m] = date.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + direction, 1));
  return target.toISOString().slice(0, 10);
}

/** Menit sejak tengah malam WIB untuk sebuah instan. */
export function jakartaMinutes(iso: string): number {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h * 60 + m;
}

/** Instan ISO dari tanggal WIB + menit sejak tengah malam. */
export function jakartaInstant(date: string, minutes: number): string {
  const h = String(Math.floor(minutes / 60)).padStart(2, "0");
  const m = String(minutes % 60).padStart(2, "0");
  return new Date(`${date}T${h}:${m}:00+07:00`).toISOString();
}

export { toJakartaDateString };
