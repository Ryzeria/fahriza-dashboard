import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, reference, summarize } from "./blood";

test("Gula darah puasa mengikuti batas ADA", () => {
  assert.equal(classify("glucose", 65, "fasting", null).level, "low");
  assert.equal(classify("glucose", 99, "fasting", null).level, "normal");
  assert.equal(classify("glucose", 100, "fasting", null).level, "borderline");
  assert.equal(classify("glucose", 125, "fasting", null).level, "borderline");
  assert.equal(classify("glucose", 126, "fasting", null).level, "high");
  assert.equal(classify("glucose", 139, "post_meal_2h", null).level, "normal");
  assert.equal(classify("glucose", 140, "post_meal_2h", null).level, "borderline");
  assert.equal(classify("glucose", 200, "post_meal_2h", null).level, "high");
  assert.equal(classify("glucose", 180, "random", null).level, "normal");
  assert.equal(classify("glucose", 200, "random", null).level, "high");
  assert.match(reference("glucose", "fasting", null).source.url, /dc26-S002/);
});

test("Kolesterol total NCEP ATP III", () => {
  assert.equal(classify("cholesterol", 199, null, null).level, "normal");
  assert.equal(classify("cholesterol", 200, null, null).level, "borderline");
  assert.equal(classify("cholesterol", 239, null, null).level, "borderline");
  assert.equal(classify("cholesterol", 240, null, null).level, "high");
});

test("Asam urat dibedakan menurut jenis kelamin", () => {
  assert.equal(classify("uric_acid", 6.5, null, "male").level, "normal");
  assert.equal(classify("uric_acid", 7.0, null, "male").level, "normal");
  assert.equal(classify("uric_acid", 7.1, null, "male").level, "high");
  assert.equal(classify("uric_acid", 6.5, null, "female").level, "high");
  assert.equal(classify("uric_acid", 2.0, null, "female").level, "low");
  assert.match(reference("uric_acid", null, null).summary, /Isi jenis kelamin/);
});

test("Ringkasan per parameter dan kondisi", () => {
  const s = summarize(
    [
      { kind: "glucose", glucose_context: "fasting", value_mg_dl: "95", measured_at: "2026-12-01T00:00:00Z" },
      { kind: "glucose", glucose_context: "fasting", value_mg_dl: 110, measured_at: "2026-12-02T00:00:00Z" },
      { kind: "glucose", glucose_context: "random", value_mg_dl: 150, measured_at: "2026-12-02T05:00:00Z" },
      { kind: "uric_acid", glucose_context: null, value_mg_dl: 7.5, measured_at: "2026-12-03T00:00:00Z" },
    ],
    "male",
  );
  const f = s.find((x) => x.key === "glucose:fasting")!;
  assert.equal(f.count, 2);
  assert.equal(f.avg, 102.5);
  assert.equal(f.outOfRange, 1);
  assert.equal(f.latest.value_mg_dl, 110);
  assert.equal(s.find((x) => x.key === "uric_acid")!.outOfRange, 1);
});
