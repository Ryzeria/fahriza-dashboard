/**
 * Utilitas tanggal dengan zona waktu Asia/Jakarta (WIB, UTC+07:00, tanpa DST).
 */
export const APP_TIMEZONE = "Asia/Jakarta";
export const APP_LOCALE = "id-ID";
const JAKARTA_OFFSET = "+07:00";

/** Tanggal kalender (YYYY-MM-DD) di Jakarta untuk sebuah instan waktu. */
export function toJakartaDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Tanggal hari ini di Jakarta (YYYY-MM-DD). */
export function todayJakarta(): string {
  return toJakartaDateString(new Date());
}

/** Instan awal hari (00:00 WIB) untuk tanggal YYYY-MM-DD. */
export function startOfJakartaDay(dateString: string): Date {
  return new Date(`${dateString}T00:00:00${JAKARTA_OFFSET}`);
}

/** Instan akhir hari (23:59:59.999 WIB) untuk tanggal YYYY-MM-DD. */
export function endOfJakartaDay(dateString: string): Date {
  return new Date(`${dateString}T23:59:59.999${JAKARTA_OFFSET}`);
}

/** Menambah n hari pada tanggal YYYY-MM-DD. */
export function addDays(dateString: string, days: number): string {
  const d = new Date(`${dateString}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Selisih hari kalender (b - a) untuk dua tanggal YYYY-MM-DD. */
export function diffDays(a: string, b: string): number {
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/** Hari dalam minggu (0 = Minggu) untuk tanggal YYYY-MM-DD. */
export function dayOfWeek(dateString: string): number {
  return new Date(`${dateString}T00:00:00Z`).getUTCDay();
}

export function formatDate(
  value: string | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" },
): string {
  if (!value) return "-";
  const date =
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? startOfJakartaDay(value) : new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(APP_LOCALE, { timeZone: APP_TIMEZONE, ...options }).format(date);
}

export function formatTime(value: string | Date | null | undefined): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(APP_LOCALE, {
    timeZone: APP_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatLongToday(date: Date = new Date()): string {
  return new Intl.DateTimeFormat(APP_LOCALE, {
    timeZone: APP_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

/** Jam saat ini (0-23) di Jakarta. */
export function jakartaHour(date: Date = new Date()): number {
  return (
    Number(new Intl.DateTimeFormat("en-GB", { timeZone: APP_TIMEZONE, hour: "2-digit", hour12: false }).format(date)) %
    24
  );
}

export function greeting(date: Date = new Date()): string {
  const h = jakartaHour(date);
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
}

/** Keterangan relatif tenggat, misal "Hari ini", "Besok", "3 hari lagi", "Terlambat 2 hari". */
export function relativeDue(dueDate: string, today: string = todayJakarta()): string {
  const d = diffDays(today, dueDate);
  if (d === 0) return "Hari ini";
  if (d === 1) return "Besok";
  if (d === -1) return "Kemarin";
  if (d > 1) return `${d} hari lagi`;
  return `Terlambat ${Math.abs(d)} hari`;
}
