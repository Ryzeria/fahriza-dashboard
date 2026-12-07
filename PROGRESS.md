# Catatan Progres Pengembangan

Dokumen ini mencatat modul yang sudah selesai dan langkah berikutnya, sehingga pengembangan bisa dilanjutkan tanpa mengulang pekerjaan yang sudah benar.

## Status modul

| Tahap | Modul | Status | Diverifikasi di Vercel |
| --- | --- | --- | --- |
| 1 | Fondasi (layout, login satu pengguna, skema DB + RLS, PWA, beranda, pengaturan) | Selesai | Ya |
| 2 | Proyek & Tugas (list, kanban, timeline, pomodoro, statistik) | Selesai | Ya |
| 3 | Kalender (bulan/minggu/hari, drag and drop, acara berulang) | Selesai | Ya |
| 3 | Habit tracker (streak, heatmap, konsistensi) | Selesai | Ya |
| 3 | Target jangka panjang (progres otomatis) | Selesai | Ya |
| 4 | Lapisan API (kuota, cache, panel kuota) | Selesai | Ya |
| 4 | Research tracker | Selesai | Ya |
| 5 | Akademik S2, Diet & olahraga | Berikutnya | |
| 6 | Trading | Belum | |
| 7 | Keuangan pribadi | Belum | |
| 8 | Jurnal harian, daftar bacaan, pengingat, statistik gabungan, ekspor/impor CSV, backup | Belum | |
| 9 | Audit akhir | Belum | |

## Alur kerja verifikasi

1. Ubah kode di repo, jalankan `npm run verify:local` (install, lint, typecheck, test, build) atau biarkan `npm run verify:watch` berjalan lalu buat file `.verify/request.json` berisi `{"steps":["lint","typecheck","test","build"]}`.
2. Commit dan push ke `main`. Vercel menjalankan `vercel-build` (lint, typecheck, test, lalu build) dan deploy otomatis.
3. Uji di https://fahriza-dashboard.vercel.app: tambah, ubah, dan hapus data, lalu hapus data uji yang tersisa.

## Lapisan API eksternal

Semua panggilan ke penyedia data lewat `cachedCall` di `src/lib/api/client.ts` (server-only). Batas tiap layanan ada di `src/lib/api/services.ts` dan tabel README. Penghitung kuota disimpan di tabel `api_usage` (fungsi `api_try_consume`), cache di `api_cache`, dan header kuota penyedia di `api_quota_status`. Modul berikutnya cukup menambah fungsi sumber data yang memanggil `cachedCall` dengan TTL yang sesuai, lalu memakai `withFallback` untuk penyedia cadangan.

## Langkah berikutnya

1. Akademik S2: jadwal kuliah mingguan, tugas, nilai dan IPK, terhubung ke kalender (tabel `courses`, `course_assignments`).
2. Diet & olahraga: pencarian makanan USDA dan Open Food Facts lewat `cachedCall` (debounce, cache dulu), log makan, air, olahraga MET, berat badan dengan rata-rata 7 hari, BMI, progres target. Rumus sudah ada di `src/lib/health/calculations.ts`.
3. Trading, keuangan, lalu modul tambahan dan audit akhir.
