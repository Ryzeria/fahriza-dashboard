import { test } from "node:test";
import assert from "node:assert/strict";
import { goalProgress, projectProgress } from "./progress";

test("Progres target manual tanpa tautan", () => {
  assert.deepEqual(goalProgress(40, { projects: [], habits: [], papers: [] }), { value: 0.4, auto: false });
  assert.equal(goalProgress(140, { projects: [], habits: [], papers: [] }).value, 1);
});

test("Progres proyek", () => {
  assert.equal(projectProgress({ status: "active", total: 4, done: 1 }), 0.25);
  assert.equal(projectProgress({ status: "completed", total: 4, done: 1 }), 1);
  assert.equal(projectProgress({ status: "active", total: 0, done: 0 }), 0);
});

test("Progres target otomatis dari proyek, habit, dan paper", () => {
  const r = goalProgress(0, {
    projects: [{ status: "active", total: 4, done: 2 }],
    habits: [{ consistency: 0.8 }, { consistency: null }],
    papers: [{ status: "published" }],
  });
  assert.equal(r.auto, true);
  assert.equal(Math.round(r.value * 1000) / 1000, Math.round(((0.5 + 0.8 + 0 + 1) / 4) * 1000) / 1000);
});
