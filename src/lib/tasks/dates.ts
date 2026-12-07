/**
 * Konversi tenggat tugas antara input formulir (tanggal + jam WIB) dan timestamptz.
 */

/** Menggabungkan tanggal (YYYY-MM-DD) dan jam (HH:MM, opsional) WIB menjadi ISO string. */
export function composeDueAt(date: string | null | undefined, time: string | null | undefined): string | null {
  if (!date) return null;
  const t = time && /^\d{2}:\d{2}$/.test(time) ? time : "23:59";
  return new Date(`${date}T${t}:00+07:00`).toISOString();
}

/** Memecah timestamptz menjadi tanggal dan jam WIB untuk diisi ke formulir. */
export function splitDueAt(iso: string | null | undefined): { date: string; time: string } {
  if (!iso) return { date: "", time: "" };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: "", time: "" };
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const hour = get("hour") === "24" ? "00" : get("hour");
  const time = `${hour}:${get("minute")}`;
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: time === "23:59" ? "" : time };
}

/** Format durasi detik menjadi "1j 25m" atau "25m". */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}j ${m}m`;
  if (m > 0 || s === 0) return `${m}m`;
  return `${s}d`;
}

/** Format jam:menit:detik untuk penghitung waktu berjalan. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}
