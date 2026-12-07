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
| 5 | Akademik S2 (jadwal, tugas, nilai, IPS/IPK skala ITS) | Selesai | Ya |
| 5 | Diet & olahraga (USDA, Open Food Facts, BMR/TDEE, MET, berat) | Selesai | Ya |
| 6 | Trading | Berikutnya | |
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

1. Trading. Catatan sumber data:
   - Crypto: harga gabungan dari CoinGecko `simple/price` (satu panggilan untuk semua koin), cadangan Binance `ticker/24hr`; candle dari Binance `klines` (data-api.binance.vision, bobot 2).
   - Saham AS: Twelve Data `quote` dan `time_series` (1 kredit per simbol), cadangan Finnhub `quote` dan Alpha Vantage.
   - Saham IDX: Twelve Data hanya menyediakan IDX di paket Pro, Finnhub gratis tidak punya candle, sehingga IDX butuh sumber lain (misalnya endpoint chart Yahoo Finance yang tidak resmi). Putuskan dulu sebelum dipakai.
   - Indikator (SMA/EMA cross, RSI, MACD, Bollinger, Stochastic, ADX, volume) dihitung di `src/lib/trading/` dengan tes, lalu digabung menjadi satu skor dengan penjelasan; backtest, paper trading, jurnal trading, dan catatan "bukan nasihat keuangan".
2. Keuangan pribadi, modul tambahan (jurnal harian, bacaan, pengingat di aplikasi, statistik gabungan, ekspor/impor CSV, backup), lalu audit akhir.
