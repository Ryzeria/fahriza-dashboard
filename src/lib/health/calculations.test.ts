import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ageFromBirthDate,
  bmi,
  bmiCategory,
  bmrMifflinStJeor,
  calorieTarget,
  exerciseCalories,
  macroTargets,
  nutrientsForQuantity,
  tdee,
  trailingAverage,
  weightGoalProgress,
} from "./calculations";

test("BMR Mifflin-St Jeor pria: 10*80 + 6.25*180 - 5*30 + 5 = 1780", () => {
  assert.equal(bmrMifflinStJeor({ sex: "male", weightKg: 80, heightCm: 180, age: 30 }), 1780);
});

test("BMR Mifflin-St Jeor wanita: 10*60 + 6.25*165 - 5*25 - 161 = 1345.25", () => {
  assert.equal(bmrMifflinStJeor({ sex: "female", weightKg: 60, heightCm: 165, age: 25 }), 1345.25);
});

test("BMR menolak input tidak valid", () => {
  assert.throws(() => bmrMifflinStJeor({ sex: "male", weightKg: 0, heightCm: 170, age: 20 }));
});

test("TDEE memakai faktor aktivitas", () => {
  assert.equal(tdee(1780, "sedentary"), 2136);
  assert.ok(Math.abs(tdee(1780, "moderate") - 2759) < 1e-9);
  assert.ok(Math.abs(tdee(1000, "very_active") - 1900) < 1e-9);
});

test("Target kalori defisit 0,5 kg/minggu mengurangi 550 kkal/hari", () => {
  assert.equal(calorieTarget(2500, -0.5, "male"), 1950);
});

test("Target kalori tidak turun di bawah batas aman", () => {
  assert.equal(calorieTarget(1400, -1, "female"), 1200);
  assert.equal(calorieTarget(1600, -1, "male"), 1500);
});

test("Pembagian makro 2000 kkal", () => {
  assert.deepEqual(macroTargets(2000), { proteinG: 150, carbsG: 200, fatG: 67 });
});

test("BMI 70 kg / 1,75 m = 22,86", () => {
  assert.equal(Math.round(bmi(70, 175) * 100) / 100, 22.86);
});

test("Kategori BMI standar Asia dan WHO", () => {
  assert.equal(bmiCategory(22.9, "asia"), "Normal");
  assert.equal(bmiCategory(24, "asia"), "Berlebih");
  assert.equal(bmiCategory(24, "who"), "Normal");
  assert.equal(bmiCategory(17, "who"), "Berat badan kurang");
});

test("Kalori olahraga MET: lari 8 MET, 70 kg, 30 menit = 280 kkal", () => {
  assert.equal(exerciseCalories(8, 70, 30), 280);
  assert.equal(exerciseCalories(0, 70, 30), 0);
});

test("Nilai gizi per porsi", () => {
  assert.deepEqual(nutrientsForQuantity({ kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 }, 150), {
    kcal: 195,
    protein: 4.1,
    carbs: 42,
    fat: 0.5,
  });
});

test("Usia dari tanggal lahir", () => {
  assert.equal(ageFromBirthDate("1995-06-15", "2026-06-14"), 30);
  assert.equal(ageFromBirthDate("1995-06-15", "2026-06-15"), 31);
});

test("Rata-rata 7 hari berbasis kalender", () => {
  const avg = trailingAverage([
    { date: "2026-01-01", value: 80 },
    { date: "2026-01-02", value: 79 },
    { date: "2026-01-08", value: 78 },
  ]);
  assert.equal(avg[0].average, 80);
  assert.equal(avg[1].average, 79.5);
  // 2026-01-08: jendela 02..08 mencakup 79 dan 78
  assert.equal(avg[2].average, 78.5);
});

test("Progres menuju berat target", () => {
  assert.equal(weightGoalProgress(90, 85, 80), 0.5);
  assert.equal(weightGoalProgress(90, 95, 80), 0);
  assert.equal(weightGoalProgress(90, 78, 80), 1);
});
