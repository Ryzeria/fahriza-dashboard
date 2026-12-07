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
| 4 | Research tracker | Berikutnya | |
| 5 | Akademik S2, Diet & olahraga | Belum | |
| 6 | Trading | Belum | |
| 7 | Keuangan pribadi | Belum | |
| 8 | Jurnal harian, daftar bacaan, pengingat, statistik gabungan, ekspor/impor CSV, backup | Belum | |
| 9 | Audit akhir | Belum | |

## Alur kerja verifikasi

1. Ubah kode di repo, jalankan `npm run verify:local` (install, lint, typecheck, test, build) atau biarkan `npm run verify:watch` berjalan lalu buat file `.verify/request.json` berisi `{"steps":["lint","typecheck","test","build"]}`.
2. Commit dan push ke `main`. Vercel menjalankan `vercel-build` (lint, typecheck, test, lalu build) dan deploy otomatis.
3. Uji di https://fahriza-dashboard.vercel.app: tambah, ubah, dan hapus data, lalu hapus data uji yang tersisa.

## Langkah berikutnya

Research tracker: CRUD paper lengkap (penulis, status, jurnal, ISSN, quartile, Scopus, OA, APC, tanggal, DOI), kanban per status, tabel berfilter, pencarian jurnal otomatis (Elsevier Serial Title, OpenAlex, DOAJ, Crossref), impor CSV SJR dan Scopus Source List, unggah naskah ke Supabase Storage, riwayat revisi, dan jumlah sitasi.
