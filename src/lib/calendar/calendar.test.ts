import { test } from "node:test";
import assert from "node:assert/strict";
import { jakartaInstant, jakartaMinutes, monthGrid, shiftDate, startOfWeek, viewRange, weekDays } from "./grid";
import { expandOccurrences } from "./recurrence";
import { layoutDay } from "./layout";

test("Awal minggu Senin dan Minggu", () => {
  // 2026-12-07 adalah Senin
  assert.equal(startOfWeek("2026-12-10", 1), "2026-12-07");
  assert.equal(startOfWeek("2026-12-10", 0), "2026-12-06");
  assert.equal(startOfWeek("2026-12-06", 1), "2026-11-30");
  assert.deepEqual(weekDays("2026-12-07").slice(0, 2), ["2026-12-07", "2026-12-08"]);
});

test("Grid bulan 42 hari dimulai Senin", () => {
  const g = monthGrid("2026-12-15");
  assert.equal(g.length, 42);
  assert.equal(g[0], "2026-11-30");
  assert.equal(g[41], "2027-01-10");
  assert.deepEqual(viewRange("week", "2026-12-10"), { start: "2026-12-07", end: "2026-12-13" });
});

test("Navigasi tanggal", () => {
  assert.equal(shiftDate("month", "2026-01-31", 1), "2026-02-01");
  assert.equal(shiftDate("month", "2026-01-15", -1), "2025-12-01");
  assert.equal(shiftDate("week", "2026-12-07", 1), "2026-12-14");
  assert.equal(shiftDate("day", "2026-12-31", 1), "2027-01-01");
});

test("Menit WIB dan instan WIB", () => {
  assert.equal(jakartaMinutes("2026-12-07T02:30:00Z"), 570);
  assert.equal(jakartaInstant("2026-12-07", 570), "2026-12-07T02:30:00.000Z");
});

test("Acara tunggal di dalam dan di luar rentang", () => {
  const ev = {
    start_at: "2026-12-07T02:00:00Z",
    end_at: "2026-12-07T03:00:00Z",
    recurrence: null,
    recurrence_until: null,
  };
  assert.equal(expandOccurrences(ev, "2026-12-01", "2026-12-31").length, 1);
  assert.equal(expandOccurrences(ev, "2026-12-08", "2026-12-31").length, 0);
});

test("Acara multi-hari ikut tampil di rentang yang beririsan", () => {
  const ev = {
    start_at: "2026-12-05T00:00:00Z",
    end_at: "2026-12-09T00:00:00Z",
    recurrence: null,
    recurrence_until: null,
  };
  assert.equal(expandOccurrences(ev, "2026-12-07", "2026-12-13").length, 1);
});

test("Pengulangan mingguan dengan batas", () => {
  const ev = {
    start_at: "2026-12-01T01:00:00Z",
    end_at: "2026-12-01T02:00:00Z",
    recurrence: "weekly",
    recurrence_until: "2026-12-20",
  };
  const occ = expandOccurrences(ev, "2026-12-07", "2026-12-31");
  assert.deepEqual(
    occ.map((o) => o.date),
    ["2026-12-08", "2026-12-15"],
  );
});

test("Pengulangan harian dan bulanan (melewati tanggal 31 yang tidak ada)", () => {
  const daily = {
    start_at: "2026-12-01T01:00:00Z",
    end_at: "2026-12-01T02:00:00Z",
    recurrence: "daily",
    recurrence_until: null,
  };
  assert.equal(expandOccurrences(daily, "2026-12-10", "2026-12-12").length, 3);
  const monthly = {
    start_at: "2027-01-31T01:00:00Z",
    end_at: "2027-01-31T02:00:00Z",
    recurrence: "monthly",
    recurrence_until: null,
  };
  assert.deepEqual(
    expandOccurrences(monthly, "2027-01-01", "2027-05-31").map((o) => o.date),
    ["2027-01-31", "2027-03-31", "2027-05-31"],
  );
});

test("Tata letak acara tumpang tindih", () => {
  const placed = layoutDay([
    { id: "a", startMin: 540, endMin: 600 },
    { id: "b", startMin: 570, endMin: 630 },
    { id: "c", startMin: 700, endMin: 760 },
  ]);
  const byId = Object.fromEntries(placed.map((p) => [p.id, p]));
  assert.equal(byId.a.columns, 2);
  assert.equal(byId.b.column, 1);
  assert.equal(byId.c.columns, 1);
  assert.equal(byId.c.column, 0);
});

test("Gabungan item kalender dari berbagai sumber", async () => {
  const { buildCalendarItems, itemsOnDate } = await import("./items");
  const items = buildCalendarItems(
    {
      events: [
        {
          id: "e1",
          title: "Rapat",
          location: null,
          start_at: "2026-12-08T02:00:00Z",
          end_at: "2026-12-08T03:00:00Z",
          all_day: false,
          color: "#000000",
          recurrence: "weekly",
          recurrence_until: null,
        },
      ],
      tasks: [{ id: "t1", title: "Laporan", due_at: "2026-12-09T07:30:00Z", status: "todo", project_color: "#111111" }],
      courses: [
        {
          id: "c1",
          name: "SIM",
          room: "R1",
          color: "#0ea5e9",
          day_of_week: 3,
          start_time: "08:00:00",
          end_time: "10:30:00",
          start_date: null,
          end_date: null,
        },
      ],
      assignments: [],
      papers: [{ id: "p1", title: "Paper A", date: "2026-12-10" }],
      revisions: [],
      projects: [],
    },
    "2026-12-07",
    "2026-12-20",
  );
  assert.equal(items.filter((i) => i.source === "event").length, 2);
  assert.equal(items.filter((i) => i.source === "course").length, 2); // Rabu 9 dan 16 Des
  const course = items.find((i) => i.source === "course")!;
  assert.equal(course.start, "2026-12-09T01:00:00.000Z");
  assert.equal(itemsOnDate(items, "2026-12-09").length, 2);
  assert.equal(itemsOnDate(items, "2026-12-10")[0].source, "paper");
});
