/**
 * Perhitungan nilai kuliah: nilai akhir berbobot, huruf mutu, IPS, dan IPK.
 * Skala huruf mengikuti peraturan akademik ITS (A, AB, B, BC, C, D, E).
 */

export const GRADE_SCALE = [
  { letter: "A", min: 86, point: 4 },
  { letter: "AB", min: 76, point: 3.5 },
  { letter: "B", min: 66, point: 3 },
  { letter: "BC", min: 61, point: 2.5 },
  { letter: "C", min: 56, point: 2 },
  { letter: "D", min: 41, point: 1 },
  { letter: "E", min: 0, point: 0 },
] as const;

export type GradeLetter = (typeof GRADE_SCALE)[number]["letter"];
export const GRADE_LETTERS = GRADE_SCALE.map((g) => g.letter) as GradeLetter[];

export function letterFromScore(score: number | null | undefined): GradeLetter | null {
  if (score == null || !Number.isFinite(score)) return null;
  const s = Math.max(0, Math.min(100, score));
  return (GRADE_SCALE.find((g) => s >= g.min) ?? GRADE_SCALE[GRADE_SCALE.length - 1]).letter;
}

export function gradePoint(letter: string | null | undefined): number | null {
  if (!letter) return null;
  const g = GRADE_SCALE.find((x) => x.letter === letter.trim().toUpperCase());
  return g ? g.point : null;
}

export type GradedItem = {
  score: number | null;
  max_score: number | null;
  weight: number | null;
  status?: string;
};

/**
 * Nilai mata kuliah (0-100) dari komponen yang sudah dinilai.
 * Komponen berbobot dihitung proporsional terhadap bobot yang sudah dinilai;
 * bila tidak ada bobot sama sekali, dipakai rata-rata persentase biasa.
 */
export function courseScore(items: GradedItem[]): { score: number | null; coveredWeight: number; totalWeight: number } {
  const graded = items.filter((i) => i.score != null && (i.max_score ?? 100) > 0);
  const totalWeight = items.reduce((a, i) => a + (i.weight ?? 0), 0);
  if (!graded.length) return { score: null, coveredWeight: 0, totalWeight };
  const pct = (i: GradedItem) => ((i.score as number) / (i.max_score ?? 100)) * 100;
  const weighted = graded.filter((i) => (i.weight ?? 0) > 0);
  if (weighted.length) {
    const covered = weighted.reduce((a, i) => a + (i.weight as number), 0);
    const sum = weighted.reduce((a, i) => a + pct(i) * (i.weight as number), 0);
    return { score: round2(sum / covered), coveredWeight: covered, totalWeight };
  }
  return { score: round2(graded.reduce((a, i) => a + pct(i), 0) / graded.length), coveredWeight: 0, totalWeight };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export type CourseForGpa = {
  credits: number | null;
  semester: string | null;
  final_grade: string | null;
};

/** IP rata-rata berbobot SKS. Mata kuliah tanpa nilai huruf atau SKS diabaikan. */
export function gpa(courses: CourseForGpa[]): { gpa: number | null; credits: number } {
  let credits = 0;
  let points = 0;
  for (const c of courses) {
    const p = gradePoint(c.final_grade);
    if (p == null || !c.credits || c.credits <= 0) continue;
    credits += c.credits;
    points += p * c.credits;
  }
  return { gpa: credits ? Math.round((points / credits) * 100) / 100 : null, credits };
}

/** IPS per semester (urut nama semester) dan IPK kumulatif. */
export function semesterSummary(courses: CourseForGpa[]) {
  const map = new Map<string, CourseForGpa[]>();
  for (const c of courses) {
    const key = c.semester?.trim() || "Tanpa semester";
    map.set(key, [...(map.get(key) ?? []), c]);
  }
  const semesters = [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "id", { numeric: true }))
    .map(([semester, list]) => ({ semester, ...gpa(list), courses: list.length }));
  return { semesters, cumulative: gpa(courses) };
}

/** Menit sejak tengah malam dari "HH:MM" atau "HH:MM:SS". */
export function timeToMinutes(t: string | null | undefined): number | null {
  if (!t) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(t);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Mendeteksi bentrok jadwal kuliah pada hari yang sama. */
export function scheduleConflicts<T extends { id: string; day_of_week: number | null; start_time: string | null; end_time: string | null }>(
  courses: T[],
): [T, T][] {
  const result: [T, T][] = [];
  for (let i = 0; i < courses.length; i++) {
    for (let j = i + 1; j < courses.length; j++) {
      const a = courses[i];
      const b = courses[j];
      if (a.day_of_week == null || a.day_of_week !== b.day_of_week) continue;
      const as = timeToMinutes(a.start_time);
      const bs = timeToMinutes(b.start_time);
      if (as == null || bs == null) continue;
      const ae = timeToMinutes(a.end_time) ?? as + 100;
      const be = timeToMinutes(b.end_time) ?? bs + 100;
      if (as < be && bs < ae) result.push([a, b]);
    }
  }
  return result;
}

export const ASSIGNMENT_KINDS = ["assignment", "quiz", "midterm", "final", "project", "presentation", "other"] as const;
export const ASSIGNMENT_KIND_LABELS: Record<string, string> = {
  assignment: "Tugas",
  quiz: "Kuis",
  midterm: "UTS",
  final: "UAS",
  project: "Proyek",
  presentation: "Presentasi",
  other: "Lainnya",
};
export const ASSIGNMENT_STATUSES = ["todo", "in_progress", "submitted", "graded"] as const;
export const ASSIGNMENT_STATUS_LABELS: Record<string, string> = {
  todo: "Belum",
  in_progress: "Dikerjakan",
  submitted: "Dikumpulkan",
  graded: "Dinilai",
};
export const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
