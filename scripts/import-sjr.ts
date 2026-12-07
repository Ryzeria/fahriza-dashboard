/**
 * Impor sekali jalan file SCImago Journal Rank (SJR) ke tabel journals di Supabase.
 *
 * Pemakaian (dari folder proyek, .env.local berisi NEXT_PUBLIC_SUPABASE_URL,
 * SUPABASE_SERVICE_ROLE_KEY, dan ALLOWED_EMAIL):
 *   npx tsx scripts/import-sjr.ts data/scimagojr_2025.csv
 *
 * Skrip memakai service role hanya di komputer lokal, mengisi user_id milik ALLOWED_EMAIL,
 * melakukan upsert per 1.000 baris berdasarkan (user_id, issn), lalu mencocokkan jumlah baris.
 * Hasil ringkas ditulis ke .verify/import-sjr.json (tanpa kunci rahasia).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { parseCsv, rowsToObjects } from "../src/lib/research/csv";
import { dedupeByIssn, detectImportKind, detectSjrYear, mapSjrRow, type JournalRecord } from "../src/lib/research/import";

const BATCH = 1000;

async function main() {
  const file = process.argv[2];
  if (!file || !existsSync(file)) throw new Error(`File CSV tidak ditemukan: ${file ?? "(kosong)"}`);
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const email = process.env.ALLOWED_EMAIL?.trim().toLowerCase();
  if (!url || !key || !email) throw new Error("NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, dan ALLOWED_EMAIL wajib ada di .env.local");

  const started = Date.now();
  const rows = parseCsv(readFileSync(file, "utf8"));
  const header = rows[0] ?? [];
  if (detectImportKind(header) !== "sjr") throw new Error("Header file bukan format SCImago (SJR)");
  const year = detectSjrYear(header);
  const objects = rowsToObjects(rows);
  const mapped = objects.map((o) => mapSjrRow(o, year)).filter((r): r is JournalRecord => r !== null);
  const records = dedupeByIssn(mapped);
  console.log(`Baris data: ${objects.length}, dengan ISSN: ${mapped.length}, unik per ISSN: ${records.length}, tahun SJR: ${year}`);

  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: users, error: userError } = await supabase.auth.admin.listUsers({ perPage: 50 });
  if (userError) throw userError;
  const user = users.users.find((u) => u.email?.toLowerCase() === email);
  if (!user) throw new Error("Pengguna ALLOWED_EMAIL tidak ditemukan di Supabase Auth");

  let done = 0;
  const failures: string[] = [];
  for (let i = 0; i < records.length; i += BATCH) {
    const chunk = records.slice(i, i + BATCH).map((r) => ({ ...r, user_id: user.id }));
    const { error } = await supabase.from("journals").upsert(chunk, { onConflict: "user_id,issn" });
    if (error) failures.push(`baris ${i + 1}-${i + chunk.length}: ${error.message}`);
    else done += chunk.length;
    process.stdout.write(`\rTerkirim ${done}/${records.length}`);
  }
  console.log("");

  const { count, error: countError } = await supabase
    .from("journals")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("data_source", "csv_sjr")
    .eq("sjr_year", year ?? 0);
  if (countError) throw countError;

  const summary = {
    finishedAt: new Date().toISOString(),
    seconds: Math.round((Date.now() - started) / 1000),
    sjrYear: year,
    csvRows: objects.length,
    rowsWithIssn: mapped.length,
    uniqueByIssn: records.length,
    upserted: done,
    inDatabase: count,
    match: count === records.length,
    failures,
  };
  mkdirSync(".verify", { recursive: true });
  writeFileSync(".verify/import-sjr.json", JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  if (!summary.match || failures.length) process.exit(1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  mkdirSync(".verify", { recursive: true });
  writeFileSync(".verify/import-sjr.json", JSON.stringify({ error: e instanceof Error ? e.message : String(e) }, null, 2));
  process.exit(1);
});
