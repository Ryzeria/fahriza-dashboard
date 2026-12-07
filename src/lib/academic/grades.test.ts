import { test } from "node:test";
import assert from "node:assert/strict";
import { courseScore, gpa, gradePoint, letterFromScore, scheduleConflicts, semesterSummary, timeToMinutes } from "./grades";

test("Huruf mutu skala ITS", () => {
  assert.equal(letterFromScore(86), "A");
  assert.equal(letterFromScore(85.99), "AB");
  assert.equal(letterFromScore(76), "AB");
  assert.equal(letterFromScore(70), "B");
  assert.equal(letterFromScore(61), "BC");
  assert.equal(letterFromScore(56), "C");
  assert.equal(letterFromScore(41), "D");
  assert.equal(letterFromScore(40), "E");
  assert.equal(letterFromScore(null), null);
  assert.equal(gradePoint("ab"), 3.5);
  assert.equal(gradePoint("X"), null);
});

test("Nilai mata kuliah berbobot, proporsional terhadap komponen yang sudah dinilai", () => {
  const items = [
    { score: 80, max_score: 100, weight: 30 }, // UTS
    { score: 45, max_score: 50, weight: 20 }, // tugas 90%
    { score: null, max_score: 100, weight: 50 }, // UAS belum
  ];
  const r = courseScore(items);
  assert.equal(r.score, 84); // (80*30 + 90*20) / 50
  assert.equal(r.coveredWeight, 50);
  assert.equal(r.totalWeight, 100);
  assert.equal(courseScore([{ score: 7, max_score: 10, weight: null }, { score: 90, max_score: 100, weight: null }]).score, 80);
  assert.equal(courseScore([]).score, null);
});

test("IPS dan IPK berbobot SKS: 44,5 / 15 = 2,97", () => {
  const courses = [
    { credits: 3, semester: "2025/2026 Gasal", final_grade: "B" },
    { credits: 3, semester: "2025/2026 Gasal", final_grade: "D" },
    { credits: 2, semester: "2025/2026 Gasal", final_grade: "AB" },
    { credits: 2, semester: "2025/2026 Gasal", final_grade: "A" },
    { credits: 3, semester: "2025/2026 Gasal", final_grade: "AB" },
    { credits: 2, semester: "2025/2026 Gasal", final_grade: "AB" },
    { credits: 3, semester: "2025/2026 Genap", final_grade: null },
  ];
  assert.deepEqual(gpa(courses), { gpa: 2.97, credits: 15 });
  const s = semesterSummary(courses);
  assert.equal(s.semesters.length, 2);
  assert.equal(s.semesters[0].gpa, 2.97);
  assert.equal(s.semesters[1].gpa, null);
});

test("Bentrok jadwal", () => {
  assert.equal(timeToMinutes("07:30:00"), 450);
  const c = [
    { id: "a", day_of_week: 1, start_time: "08:00", end_time: "10:30" },
    { id: "b", day_of_week: 1, start_time: "10:00", end_time: "12:00" },
    { id: "c", day_of_week: 1, start_time: "10:30", end_time: "12:00" },
    { id: "d", day_of_week: 2, start_time: "08:00", end_time: "10:00" },
  ];
  assert.deepEqual(
    scheduleConflicts(c).map(([x, y]) => `${x.id}${y.id}`),
    ["ab", "bc"],
  );
});
