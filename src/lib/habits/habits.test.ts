import { test } from "node:test";
import assert from "node:assert/strict";
import { bestStreak, consistency, currentStreak, heatmap, isScheduled } from "./stats";

const daily = {
  frequency: "daily",
  target_count: 1,
  days_of_week: [0, 1, 2, 3, 4, 5, 6],
  created_at: "2026-11-01T00:00:00Z",
};
const weekdays = { ...daily, days_of_week: [1, 2, 3, 4, 5] };
const weekly = {
  frequency: "weekly",
  target_count: 3,
  days_of_week: [0, 1, 2, 3, 4, 5, 6],
  created_at: "2026-11-01T00:00:00Z",
};
const map = (dates: string[], v = 1) => new Map(dates.map((d) => [d, v]));

test("Jadwal habit hari kerja", () => {
  assert.equal(isScheduled(weekdays, "2026-12-07"), true); // Senin
  assert.equal(isScheduled(weekdays, "2026-12-06"), false); // Minggu
});

test("Streak harian: hari ini belum selesai tidak memutus streak", () => {
  const logs = map(["2026-12-04", "2026-12-05", "2026-12-06"]);
  assert.equal(currentStreak(daily, logs, "2026-12-07"), 3);
  logs.set("2026-12-07", 1);
  assert.equal(currentStreak(daily, logs, "2026-12-07"), 4);
  assert.equal(currentStreak(daily, map(["2026-12-04"]), "2026-12-07"), 0);
});

test("Streak hari kerja melewati akhir pekan", () => {
  const logs = map(["2026-12-03", "2026-12-04", "2026-12-07"]); // Kam, Jum, Sen
  assert.equal(currentStreak(weekdays, logs, "2026-12-07"), 3);
});

test("Streak mingguan dengan target 3 kali", () => {
  const logs = map(["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-30", "2026-12-01", "2026-12-02"]);
  assert.equal(currentStreak(weekly, logs, "2026-12-07"), 2);
});

test("Streak terbaik", () => {
  const logs = map(["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-05", "2026-11-06"]);
  assert.equal(bestStreak(daily, logs, "2026-12-07"), 3);
});

test("Konsistensi 7 hari terakhir", () => {
  const logs = map(["2026-12-01", "2026-12-02", "2026-12-04"]);
  // Rentang 01..07; hari ini (07) belum selesai sehingga tidak dihitung -> 3/6
  assert.equal(consistency(daily, logs, "2026-12-07", 7), 0.5);
});

test("Konsistensi dibatasi sejak habit dibuat", () => {
  const fresh = { ...daily, created_at: "2026-12-06T00:00:00Z" };
  assert.equal(consistency(fresh, map(["2026-12-06"]), "2026-12-07", 30), 1);
  assert.equal(consistency(fresh, new Map(), "2026-12-06", 30), null);
});

test("Heatmap 53 minggu", () => {
  const hm = heatmap([{ habit: daily, logs: map(["2026-12-07"]) }], "2026-12-07");
  assert.equal(hm.length, 53);
  const last = hm[52];
  assert.equal(last[0].date, "2026-12-07");
  assert.equal(last[0].value, 1);
  assert.equal(last[1].value, -1);
});
