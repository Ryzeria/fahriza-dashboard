import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, diffDays, relativeDue, startOfJakartaDay, toJakartaDateString } from "./date";

test("Tanggal Jakarta dari instan UTC", () => {
  // 2026-11-28 18:00 UTC = 2026-11-29 01:00 WIB
  assert.equal(toJakartaDateString(new Date("2026-11-28T18:00:00Z")), "2026-11-29");
  assert.equal(toJakartaDateString(new Date("2026-11-28T16:59:59Z")), "2026-11-28");
});

test("Awal hari WIB", () => {
  assert.equal(startOfJakartaDay("2026-11-29").toISOString(), "2026-11-28T17:00:00.000Z");
});

test("Aritmetika tanggal", () => {
  assert.equal(addDays("2026-02-27", 2), "2026-03-01");
  assert.equal(diffDays("2026-11-29", "2026-12-01"), 2);
});

test("Keterangan tenggat relatif", () => {
  assert.equal(relativeDue("2026-11-29", "2026-11-29"), "Hari ini");
  assert.equal(relativeDue("2026-11-30", "2026-11-29"), "Besok");
  assert.equal(relativeDue("2026-12-02", "2026-11-29"), "3 hari lagi");
  assert.equal(relativeDue("2026-11-27", "2026-11-29"), "Terlambat 2 hari");
});
