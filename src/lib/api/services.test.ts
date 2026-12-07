import { test } from "node:test";
import assert from "node:assert/strict";
import { SERVICES, effectiveLimits, untilNextUtcDay, usageRatio, windowEnd, windowStart } from "./services";

test("windowStart memotong ke awal jendela UTC (sama dengan SQL api_window_start)", () => {
  const at = new Date("2026-12-09T10:37:45Z"); // Rabu
  assert.equal(windowStart("minute", at).toISOString(), "2026-12-09T10:37:00.000Z");
  assert.equal(windowStart("hour", at).toISOString(), "2026-12-09T10:00:00.000Z");
  assert.equal(windowStart("day", at).toISOString(), "2026-12-09T00:00:00.000Z");
  assert.equal(windowStart("week", at).toISOString(), "2026-12-07T00:00:00.000Z");
  assert.equal(windowStart("month", at).toISOString(), "2026-12-01T00:00:00.000Z");
  // 23.30 WIB tanggal 9 masih tanggal 9 UTC (16.30)
  assert.equal(windowStart("day", new Date("2026-12-09T23:30:00+07:00")).toISOString(), "2026-12-09T00:00:00.000Z");
  // Minggu masuk minggu yang dimulai Senin sebelumnya
  assert.equal(windowStart("week", new Date("2026-12-13T23:00:00Z")).toISOString(), "2026-12-07T00:00:00.000Z");
});

test("windowEnd menambah satu jendela", () => {
  assert.equal(windowEnd("month", new Date("2026-12-01T00:00:00Z")).toISOString(), "2027-01-01T00:00:00.000Z");
  assert.equal(windowEnd("week", new Date("2026-12-07T00:00:00Z")).toISOString(), "2026-12-14T00:00:00.000Z");
});

test("untilNextUtcDay menghitung sisa waktu sampai tengah malam UTC", () => {
  assert.equal(untilNextUtcDay(new Date("2026-12-09T22:00:00Z")), 2 * 3600_000);
});

test("usageRatio mengambil jendela yang paling penuh", () => {
  const limits = SERVICES.twelvedata.limits;
  assert.equal(usageRatio(limits, {}), 0);
  assert.equal(usageRatio(limits, { minute: 4, day: 78 }), 0.5);
  assert.equal(usageRatio(limits, { minute: 1, day: 702 }), 0.9);
});

test("batas yang ditegakkan tidak melebihi batas resmi", () => {
  assert.deepEqual(SERVICES.twelvedata.limits, [
    { window: "minute", limit: 8 },
    { window: "day", limit: 780 },
  ]);
  assert.ok(SERVICES.coingecko.limits.find((l) => l.window === "month")!.limit < 10000);
  assert.ok(SERVICES.alphavantage.limits.find((l) => l.window === "day")!.limit < 25);
  assert.ok(SERVICES.usda.limits[0].limit < 1000);
  assert.ok(SERVICES.off_search.limits[0].limit < 10);
});

test("OpenAlex memakai anggaran lebih besar bila key diisi", () => {
  const day = (hasKey: boolean) => effectiveLimits(SERVICES.openalex, hasKey).find((l) => l.window === "day")!.limit;
  assert.ok(day(false) < 10_000);
  assert.ok(day(true) > 100_000);
});

test("semua env key yang diminta tertulis persis", () => {
  const keys = Object.values(SERVICES)
    .map((s) => s.envKey)
    .filter(Boolean);
  for (const name of [
    "ELSEVIER_API_KEY",
    "USDA_FDC_API_KEY",
    "TWELVE_DATA_API_KEY",
    "ALPHA_VANTAGE_API_KEY",
    "FINNHUB_API_KEY",
    "COINGECKO_DEMO_API_KEY",
  ]) {
    assert.ok(keys.includes(name), name);
  }
});
