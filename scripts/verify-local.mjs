#!/usr/bin/env node
/**
 * Menjalankan seluruh pemeriksaan lokal berurutan: install, lint, typecheck, test, build.
 * Output setiap langkah disimpan di .verify/<langkah>.log dan ringkasannya di .verify/summary.json.
 * Pemakaian: npm run verify:local   (atau: node scripts/verify-local.mjs lint typecheck)
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ALL_STEPS = {
  install: "npm install --no-audit --no-fund",
  lint: "npx eslint . --max-warnings=0",
  typecheck: "npx tsc --noEmit",
  test: "npm test",
  build: "npx next build",
};

const requested = process.argv.slice(2);
const steps = requested.length ? requested : Object.keys(ALL_STEPS);
const outDir = join(process.cwd(), ".verify");
mkdirSync(outDir, { recursive: true });

const summary = { startedAt: new Date().toISOString(), node: process.version, platform: process.platform, steps: [] };
writeFileSync(join(outDir, "summary.json"), JSON.stringify({ ...summary, running: true }, null, 2));

for (const step of steps) {
  const cmd = ALL_STEPS[step];
  if (!cmd) {
    console.error(`Langkah tidak dikenal: ${step}`);
    process.exit(2);
  }
  console.log(`\n=== ${step}: ${cmd}`);
  const t0 = Date.now();
  const res = spawnSync(cmd, {
    shell: true,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, FORCE_COLOR: "0", NEXT_TELEMETRY_DISABLED: "1", CI: "1" },
  });
  const output = `${res.stdout ?? ""}${res.stderr ?? ""}`;
  writeFileSync(join(outDir, `${step}.log`), output);
  const ok = res.status === 0;
  summary.steps.push({ step, ok, exitCode: res.status, seconds: Math.round((Date.now() - t0) / 1000) });
  console.log(output.split("\n").slice(-25).join("\n"));
  console.log(ok ? `=== ${step}: BERHASIL` : `=== ${step}: GAGAL (kode ${res.status})`);
  writeFileSync(join(outDir, "summary.json"), JSON.stringify({ ...summary, running: true }, null, 2));
  if (!ok) break;
}

summary.finishedAt = new Date().toISOString();
summary.ok = summary.steps.length === steps.length && summary.steps.every((s) => s.ok);
writeFileSync(join(outDir, "summary.json"), JSON.stringify(summary, null, 2));
console.log(`\nSelesai: ${summary.ok ? "SEMUA BERHASIL" : "ADA YANG GAGAL"} (lihat folder .verify)`);
process.exit(summary.ok ? 0 : 1);
