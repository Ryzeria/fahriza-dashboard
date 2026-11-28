/**
 * Perhitungan kesehatan: BMR (Mifflin-St Jeor), TDEE, target kalori, BMI,
 * kalori olahraga berbasis MET, dan rata-rata bergerak berat badan.
 */

export type Sex = "male" | "female";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very_active";

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: "Minim aktivitas (kerja duduk)",
  light: "Ringan (olahraga 1-3 hari/minggu)",
  moderate: "Sedang (olahraga 3-5 hari/minggu)",
  active: "Aktif (olahraga 6-7 hari/minggu)",
  very_active: "Sangat aktif (kerja fisik berat)",
};

/** Energi per kilogram jaringan tubuh, dipakai untuk konversi defisit/surplus. */
export const KCAL_PER_KG = 7700;

export function ageFromBirthDate(birthDate: string, today: string): number {
  const [by, bm, bd] = birthDate.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age;
}

/** BMR Mifflin-St Jeor dalam kkal/hari. */
export function bmrMifflinStJeor(params: { sex: Sex; weightKg: number; heightCm: number; age: number }): number {
  const { sex, weightKg, heightCm, age } = params;
  if (weightKg <= 0 || heightCm <= 0 || age <= 0) throw new RangeError("Berat, tinggi, dan usia harus positif");
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === "male" ? base + 5 : base - 161;
}

export function tdee(bmr: number, activity: ActivityLevel): number {
  return bmr * ACTIVITY_FACTORS[activity];
}

/**
 * Target kalori harian dari TDEE dan perubahan berat per minggu (kg, negatif untuk turun).
 * Hasil dibatasi agar tidak di bawah batas aman minimum.
 */
export function calorieTarget(tdeeValue: number, weeklyChangeKg: number, sex: Sex): number {
  const dailyAdjustment = (weeklyChangeKg * KCAL_PER_KG) / 7;
  const floor = sex === "male" ? 1500 : 1200;
  return Math.max(floor, Math.round(tdeeValue + dailyAdjustment));
}

/** Pembagian makronutrien default (protein 30%, karbohidrat 40%, lemak 30%) dalam gram. */
export function macroTargets(kcal: number, split = { protein: 0.3, carbs: 0.4, fat: 0.3 }) {
  return {
    proteinG: Math.round((kcal * split.protein) / 4),
    carbsG: Math.round((kcal * split.carbs) / 4),
    fatG: Math.round((kcal * split.fat) / 9),
  };
}

export function bmi(weightKg: number, heightCm: number): number {
  if (weightKg <= 0 || heightCm <= 0) throw new RangeError("Berat dan tinggi harus positif");
  const m = heightCm / 100;
  return weightKg / (m * m);
}

export type BmiStandard = "who" | "asia";

export function bmiCategory(value: number, standard: BmiStandard = "asia"): string {
  if (standard === "asia") {
    if (value < 18.5) return "Berat badan kurang";
    if (value < 23) return "Normal";
    if (value < 25) return "Berlebih";
    if (value < 30) return "Obesitas I";
    return "Obesitas II";
  }
  if (value < 18.5) return "Berat badan kurang";
  if (value < 25) return "Normal";
  if (value < 30) return "Berlebih";
  return "Obesitas";
}

/** Kalori terbakar = MET x berat (kg) x durasi (jam). */
export function exerciseCalories(met: number, weightKg: number, durationMin: number): number {
  if (met <= 0 || weightKg <= 0 || durationMin <= 0) return 0;
  return met * weightKg * (durationMin / 60);
}

/** Nilai gizi untuk sejumlah gram makanan berdasarkan nilai per 100 g. */
export function nutrientsForQuantity(
  per100g: { kcal: number; protein: number; carbs: number; fat: number },
  quantityG: number,
) {
  const f = quantityG / 100;
  const r = (n: number) => Math.round(n * f * 10) / 10;
  return { kcal: r(per100g.kcal), protein: r(per100g.protein), carbs: r(per100g.carbs), fat: r(per100g.fat) };
}

/**
 * Rata-rata bergerak berbasis kalender: untuk setiap titik, rata-rata semua
 * pengukuran dalam jendela `windowDays` hari terakhir (termasuk hari itu).
 */
export function trailingAverage(points: { date: string; value: number }[], windowDays = 7) {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((p, i) => {
    const end = Date.parse(`${p.date}T00:00:00Z`);
    const start = end - (windowDays - 1) * 86_400_000;
    let sum = 0;
    let n = 0;
    for (let j = i; j >= 0; j--) {
      const t = Date.parse(`${sorted[j].date}T00:00:00Z`);
      if (t < start) break;
      sum += sorted[j].value;
      n++;
    }
    return { date: p.date, value: p.value, average: Math.round((sum / n) * 100) / 100 };
  });
}

/** Persentase progres menuju berat target, dihitung dari berat awal. */
export function weightGoalProgress(startKg: number, currentKg: number, goalKg: number): number {
  const total = goalKg - startKg;
  if (total === 0) return 1;
  const done = currentKg - startKg;
  return Math.min(1, Math.max(0, done / total));
}
