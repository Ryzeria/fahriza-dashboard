#!/usr/bin/env node
/**
 * Pengawas verifikasi lokal. Jalankan sekali (npm run verify:watch), lalu setiap kali file
 * .verify/request.json dibuat, langkah yang diminta dijalankan lewat verify-local.mjs.
 * Contoh isi request: {"steps": ["install", "lint", "typecheck", "test", "build"]}
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), ".verify");
const request = join(dir, "request.json");
mkdirSync(dir, { recursive: true });
writeFileSync(
  join(dir, "watcher.json"),
  JSON.stringify({ startedAt: new Date().toISOString(), pid: process.pid }, null, 2),
);
console.log("Menunggu permintaan verifikasi di .verify/request.json ...");

const ALLOWED = new Set(["install", "lint", "typecheck", "test", "build", "import-sjr"]);

function tick() {
  if (!existsSync(request)) return;
  let steps = [];
  try {
    const parsed = JSON.parse(readFileSync(request, "utf8"));
    steps = (parsed.steps ?? []).filter((s) => ALLOWED.has(s));
  } catch {
    steps = [];
  }
  renameSync(request, join(dir, "request.taken.json"));
  if (!steps.length) return;
  console.log(`\n>>> Verifikasi: ${steps.join(", ")}`);
  spawnSync(process.execPath, [join("scripts", "verify-local.mjs"), ...steps], { stdio: "inherit" });
  writeFileSync(
    join(dir, "watcher.json"),
    JSON.stringify({ lastRunAt: new Date().toISOString(), pid: process.pid }, null, 2),
  );
}

setInterval(tick, 2000);
