import { test } from "node:test";
import assert from "node:assert/strict";
import { composeDueAt, formatClock, formatDuration, splitDueAt } from "./dates";
import { buildTimeline } from "./timeline";
import { completedPerDay, completionStreak, focusByProject, focusMinutesPerDay, productivitySummary } from "./stats";
import { nextPhase, phaseSeconds, remainingSeconds } from "./pomodoro";

test("Tenggat WIB dikonversi ke UTC dan kembali", () => {
  assert.equal(composeDueAt("2026-12-01", "09:30"), "2026-12-01T02:30:00.000Z");
  assert.equal(composeDueAt("2026-12-01", ""), "2026-12-01T16:59:00.000Z");
  assert.equal(composeDueAt("", "10:00"), null);
  assert.deepEqual(splitDueAt("2026-12-01T02:30:00.000Z"), { date: "2026-12-01", time: "09:30" });
  assert.deepEqual(splitDueAt("2026-12-01T16:59:00.000Z"), { date: "2026-12-01", time: "" });
  assert.deepEqual(splitDueAt(null), { date: "", time: "" });
});

test("Format durasi dan jam", () => {
  assert.equal(formatDuration(5400), "1j 30m");
  assert.equal(formatDuration(1500), "25m");
  assert.equal(formatDuration(0), "0m");
  assert.equal(formatDuration(43), "43d");
  assert.equal(formatClock(65), "01:05");
  assert.equal(formatClock(3725), "1:02:05");
});

test("Timeline: rentang minimal dan posisi batang", () => {
  const t = buildTimeline(
    [
      { id: "a", start: "2026-12-01", end: "2026-12-05" },
      { id: "b", start: null, end: "2026-12-10" },
      { id: "c", start: null, end: null },
    ],
    "2026-11-29",
  );
  assert.equal(t.rangeStart, "2026-11-26");
  assert.equal(t.days.length, 28);
  assert.equal(t.todayIndex, 3);
  assert.deepEqual(t.bars[0], { id: "a", offset: 5, span: 5, startsBefore: false, endsAfter: false, milestone: false });
  assert.equal(t.bars[1].milestone, true);
  assert.equal(t.bars[1].span, 1);
  assert.equal(t.bars.length, 2);
});

test("Timeline: tanggal terbalik tetap valid dan rentang panjang dipotong", () => {
  const t = buildTimeline([{ id: "x", start: "2026-01-10", end: "2026-01-05" }], "2026-01-01", {
    maxDays: 30,
    minDays: 7,
  });
  assert.equal(t.bars[0].span, 6);
  const long = buildTimeline([{ id: "y", start: "2025-01-01", end: "2027-01-01" }], "2026-06-01", { maxDays: 40 });
  assert.equal(long.days.length, 40);
  assert.equal(long.bars[0].startsBefore, true);
  assert.equal(long.bars[0].endsAfter, true);
});

test("Statistik tugas selesai per hari (WIB) dan streak", () => {
  const tasks = [
    { status: "done", completed_at: "2026-11-28T18:00:00Z", due_at: null, created_at: "" }, // 29 Nov WIB
    { status: "done", completed_at: "2026-11-28T10:00:00Z", due_at: null, created_at: "" }, // 28 Nov WIB
    { status: "todo", completed_at: null, due_at: null, created_at: "" },
  ];
  const perDay = completedPerDay(tasks, "2026-11-29", 3);
  assert.deepEqual(perDay, [
    { date: "2026-11-27", value: 0 },
    { date: "2026-11-28", value: 1 },
    { date: "2026-11-29", value: 1 },
  ]);
  assert.equal(completionStreak(perDay), 2);
  assert.equal(
    completionStreak([
      { date: "a", value: 1 },
      { date: "b", value: 0 },
    ]),
    1,
  );
});

test("Statistik fokus per hari dan per proyek", () => {
  const entries = [
    { started_at: "2026-11-29T01:00:00Z", duration_seconds: 1500, project_id: "p1" },
    { started_at: "2026-11-29T03:00:00Z", duration_seconds: 900, project_id: "p1" },
    { started_at: "2026-11-28T03:00:00Z", duration_seconds: 600, project_id: null },
  ];
  assert.deepEqual(focusMinutesPerDay(entries, "2026-11-29", 2), [
    { date: "2026-11-28", value: 10 },
    { date: "2026-11-29", value: 40 },
  ]);
  assert.deepEqual(focusByProject(entries), [
    { projectId: "p1", minutes: 40 },
    { projectId: null, minutes: 10 },
  ]);
});

test("Ringkasan produktivitas", () => {
  const now = new Date("2026-11-29T00:00:00Z");
  const s = productivitySummary(
    [
      { status: "done", completed_at: "2026-11-20T00:00:00Z", due_at: "2026-11-21T00:00:00Z", created_at: "" },
      { status: "done", completed_at: "2026-11-25T00:00:00Z", due_at: "2026-11-21T00:00:00Z", created_at: "" },
      { status: "todo", completed_at: null, due_at: "2026-11-01T00:00:00Z", created_at: "" },
      { status: "cancelled", completed_at: null, due_at: null, created_at: "" },
    ],
    now,
  );
  assert.equal(s.total, 3);
  assert.equal(s.done, 2);
  assert.equal(s.overdue, 1);
  assert.equal(s.onTimeRate, 0.5);
});

test("Pomodoro: durasi dan urutan fase", () => {
  const cfg = { workMin: 25, breakMin: 5 };
  assert.equal(phaseSeconds("work", cfg), 1500);
  assert.equal(phaseSeconds("long_break", cfg), 900);
  assert.equal(nextPhase("work", 1, cfg), "short_break");
  assert.equal(nextPhase("work", 4, cfg), "long_break");
  assert.equal(nextPhase("short_break", 1, cfg), "work");
  assert.equal(remainingSeconds(0, 60_000, 1500), 1440);
  assert.equal(remainingSeconds(0, 2_000_000, 1500), 0);
});
