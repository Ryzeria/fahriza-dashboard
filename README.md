# Fahriza Dashboard

Dashboard web pribadi untuk mengatur pekerjaan, riset, akademik, kesehatan, trading, dan keuangan dalam satu tempat. Aplikasi ini dirancang untuk **satu pengguna**: semua halaman wajib login, pendaftaran akun baru dimatikan, dan setiap tabel database dilindungi Row Level Security (RLS).

## Teknologi

| Bagian | Pilihan |
| --- | --- |
| Framework | Next.js 16 (App Router) + TypeScript |
| Tampilan | Tailwind CSS v4, komponen gaya shadcn/ui (Radix UI), lucide-react, Recharts |
| Database, login, file | Supabase (PostgreSQL, Auth, Storage), paket gratis |
| Akses data | Supabase client (`@supabase/ssr`) sehingga RLS selalu berlaku |
| Hosting | Vercel paket Hobby (gratis), deploy otomatis setiap push ke `main` |
| Zona waktu | Asia/Jakarta (WIB) |

Akses data memakai Supabase client, bukan Prisma. Prisma terhubung sebagai superuser database sehingga RLS tidak berlaku, sedangkan Supabase client membawa sesi login pengguna sehingga setiap query otomatis dibatasi oleh RLS.

## Struktur folder

```
src/
  app/
    (app)/            halaman yang wajib login (beranda dan semua modul)
    login/            halaman dan server action login
    auth/callback/    penukar kode tautan email menjadi sesi
    api/              route handler (pencarian global, cron)
  components/
    ui/               komponen dasar (button, card, dialog, dll.)
    layout/           sidebar, topbar, command palette, tema
    dashboard/        kartu ringkasan beranda
  lib/
    supabase/         klien Supabase (browser, server, proxy, admin) dan tipe database
    health/           perhitungan BMR, TDEE, BMI, MET (beserta tes)
    date.ts           utilitas tanggal WIB (beserta tes)
  proxy.ts            middleware Next.js 16: menyegarkan sesi dan mewajibkan login
supabase/migrations/  skema SQL lengkap semua modul + RLS + storage
public/               ikon PWA dan service worker
```

## Menjalankan secara lokal

Prasyarat: Node.js 20.9 atau lebih baru dan npm.

```bash
git clone https://github.com/Ryzeria/fahriza-dashboard.git
cd fahriza-dashboard
npm install
cp .env.example .env.local   # lalu isi nilainya (lihat tabel di bawah)
npm run dev                  # buka http://localhost:3000
```

Perintah lain:

| Perintah | Fungsi |
| --- | --- |
| `npm run lint` | ESLint |
| `npm run typecheck` | Pengecekan tipe TypeScript |
| `npm test` | Tes unit perhitungan penting (kalori, BMR, tanggal, indikator) |
| `npm run build` | Build produksi |
| `npm run check` | lint + typecheck + test sekaligus |

Saat deploy, Vercel menjalankan `vercel-build`, yaitu `check` lalu `next build`. Deploy otomatis gagal jika lint, tipe, atau tes bermasalah sehingga versi rusak tidak pernah tayang.

## Menyiapkan Supabase

Project Supabase **fahriza-dashboard** (region Singapura) sudah dibuat dan skemanya sudah diterapkan. Jika suatu saat perlu membuat ulang dari nol:

1. Buka [supabase.com/dashboard](https://supabase.com/dashboard), klik **New project**, pilih region **Southeast Asia (Singapore)**.
2. Buka **SQL Editor**, tempel isi `supabase/migrations/20261129000001_init_schema.sql`, lalu klik **Run**.

Langkah wajib setelah project siap:

1. **Buat akun satu-satunya.** Buka **Authentication > Users > Add user > Create new user**, isi email dan kata sandi, centang **Auto Confirm User**. Database menolak pembuatan akun kedua lewat trigger `enforce_single_user`.
2. **Matikan pendaftaran.** Buka **Authentication > Sign In / Providers**, nonaktifkan **Allow new users to sign up**.
3. **Atur URL.** Buka **Authentication > URL Configuration**. Isi **Site URL** dengan URL Vercel (misalnya `https://fahriza-dashboard.vercel.app`) dan tambahkan `http://localhost:3000/**` serta `https://fahriza-dashboard*.vercel.app/**` ke **Redirect URLs** agar login lewat tautan email berfungsi.
4. **Ambil kunci.** Buka **Project Settings > API Keys**. Salin *Project URL*, *publishable key* (`sb_publishable_...`), dan *secret key* / `service_role`.

### Menjaga project gratis tetap aktif

Project Supabase gratis dijeda setelah sekitar 7 hari tanpa aktivitas. Vercel Cron memanggil `/api/cron/keepalive` setiap hari pukul 06.00 WIB untuk menjalankan query ringan `select now()` lewat fungsi `public.ping()`, sehingga project tetap aktif selama aplikasi ter-deploy.

## Menyiapkan Vercel

Project Vercel **fahriza-dashboard** sudah terhubung ke repo ini sehingga setiap push ke `main` otomatis ter-deploy. Jika perlu mengulang:

1. Buka [vercel.com/new](https://vercel.com/new), impor repo `Ryzeria/fahriza-dashboard`. Framework terdeteksi otomatis sebagai Next.js.
2. Buka **Settings > Environment Variables** dan isi semua variabel di tabel berikut untuk lingkungan *Production*, *Preview*, dan *Development*.
3. Klik **Deployments > Redeploy** setelah menambah atau mengubah variabel.

Untuk menarik variabel Vercel ke lokal: `npx vercel link` lalu `npx vercel env pull .env.local`.

## Environment variable

Semua kunci disimpan di `.env.local` (lokal) dan di pengaturan Vercel. File `.env*` sudah masuk `.gitignore` sehingga tidak pernah ikut ter-commit. Variabel tanpa awalan `NEXT_PUBLIC_` hanya dibaca di server.

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Ya | Project URL Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Ya | Publishable key (`sb_publishable_...`) atau legacy anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Untuk pengingat & backup | Secret key Supabase, **rahasia** |
| `ALLOWED_EMAIL` | Disarankan | Email satu-satunya yang boleh masuk |
| `CRON_SECRET` | Ya untuk cron | String acak minimal 16 karakter. Vercel mengirimkannya otomatis ke endpoint cron |
| `NEXT_PUBLIC_SITE_URL` | Disarankan | URL aplikasi, dipakai untuk tautan email |
| `ELSEVIER_API_KEY` | Modul riset | Cek indeks Scopus |
| `USDA_FDC_API_KEY` | Modul kesehatan | Data gizi USDA |
| `TWELVE_DATA_API_KEY` | Modul trading | Saham global dan IDX |
| `ALPHA_VANTAGE_API_KEY` | Opsional | Cadangan data saham |
| `FINNHUB_API_KEY` | Opsional | Kuotasi saham |
| `COINGECKO_DEMO_API_KEY` | Opsional | Harga crypto dengan batas lebih longgar |
| `OPENALEX_API_KEY` | Opsional | Menaikkan anggaran harian OpenAlex dari US$0,01 ke US$1 (gratis) |
| `RESEND_API_KEY`, `REMINDER_EMAIL_FROM` | Ditunda | Email pengingat. Belum dipakai; pengingat saat ini berupa notifikasi di aplikasi |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Opsional | Notifikasi push PWA |

Membuat `CRON_SECRET` acak: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

## Cara mendapatkan API key gratis

| Layanan | Langkah |
| --- | --- |
| **Elsevier Scopus** | Daftar di [dev.elsevier.com](https://dev.elsevier.com/), buka **I want an API Key > Create API Key**, isi label dan URL situs (boleh URL Vercel). Serial Title API gratis untuk pemakaian non-komersial. |
| **USDA FoodData Central** | Isi formulir di [fdc.nal.usda.gov/api-key-signup](https://fdc.nal.usda.gov/api-key-signup). Kunci dikirim ke email. |
| **Twelve Data** | Daftar di [twelvedata.com](https://twelvedata.com/), kunci ada di **Dashboard > API Keys**. Paket Basic gratis (800 request/hari). |
| **Alpha Vantage** | Isi formulir di [alphavantage.co/support/#api-key](https://www.alphavantage.co/support/#api-key). |
| **Finnhub** | Daftar di [finnhub.io/register](https://finnhub.io/register), kunci tampil di dashboard. |
| **CoinGecko Demo** | Daftar di [coingecko.com/en/api/pricing](https://www.coingecko.com/en/api/pricing), pilih **Demo (free)**, buat kunci di **Developer Dashboard**. |
| **OpenAlex** (opsional) | Buat akun di [openalex.org](https://openalex.org/), salin kunci dari **Settings > API**. |
| Tanpa kunci | Open Food Facts, SCImago (lewat impor CSV), DOAJ, Crossref, OpenAlex (anggaran kecil), dan data candlestick publik Binance. |

## Batas paket gratis dan cara aplikasi menghematnya

Batas di bawah ini diambil dari dokumentasi resmi tiap penyedia pada 7 Desember 2026. Aplikasi menegakkan batas yang sedikit lebih rendah (kolom terakhir) supaya selalu tersisa ruang aman. Penyedia bisa mengubah batasnya sewaktu-waktu, jadi cek ulang tautan sumber bila ada perubahan.

| Layanan | Per menit | Per hari | Per minggu/bulan | Batas yang ditegakkan aplikasi | Sumber |
| --- | --- | --- | --- | --- | --- |
| Elsevier Scopus (Serial Title) | 6 per detik | - | 20.000 per 7 hari | 300/menit, 19.000/minggu | [dev.elsevier.com](https://dev.elsevier.com/api_key_settings.html) |
| USDA FoodData Central | 1.000 per jam per IP | - | - | 900/jam | [fdc.nal.usda.gov](https://fdc.nal.usda.gov/api-guide) |
| Twelve Data (Basic) | 8 kredit | 800 kredit (reset 00.00 UTC) | - | 8/menit, 780/hari | [twelvedata.com](https://twelvedata.com/pricing) |
| Alpha Vantage | tidak disebut | 25 permintaan | - | 5/menit, 24/hari | [alphavantage.co](https://www.alphavantage.co/support/) |
| Finnhub | 60 permintaan | - | - | 55/menit | [finnhub.io](https://finnhub.io/pricing) |
| CoinGecko Demo | sekitar 30 permintaan | - | 10.000 kredit per bulan | 25/menit, 9.500/bulan | [coingecko.com](https://www.coingecko.com/en/api/pricing) |
| Open Food Facts | 100 baca produk, 10 pencarian (per IP) | - | - | 90 produk/menit, 9 pencarian/menit | [openfoodfacts.github.io](https://openfoodfacts.github.io/openfoodfacts-server/api/) |
| Crossref (polite pool, dengan `mailto`) | 10/detik untuk satu DOI, 3/detik untuk daftar | tanpa kuota | - | 120/menit | [crossref.org](https://www.crossref.org/documentation/retrieve-metadata/rest-api/access-and-authentication/) |
| OpenAlex | 100 per detik | anggaran US$0,01 tanpa key, US$1 dengan key gratis | - | 9.000 mikro-USD/hari tanpa key (sekitar 90 pencarian jurnal) | [developers.openalex.org](https://developers.openalex.org/api-reference/authentication) |
| DOAJ | 2 per detik (burst 5) | - | - | 60/menit | [doaj.org](https://doaj.org/api/docs) |
| Binance data publik | 6.000 bobot per IP (klines berbobot 2) | - | - | 3.000 bobot/menit | [binance.com](https://www.binance.com/en/support/articles/360004492232) |

Catatan biaya OpenAlex: mengambil satu record (misalnya sitasi sebuah DOI) gratis, filter/daftar US$0,10 per 1.000 panggilan, dan pencarian teks US$1 per 1.000. Karena itu pencarian jurnal memakai filter `display_name.search`, bukan parameter `search`. Dokumentasi OpenAlex sendiri menyebut dua angka berbeda untuk anggaran tanpa key (US$0,01 dan US$0,10), sehingga aplikasi memakai angka yang lebih kecil. Finnhub paket gratis tidak menyediakan candle saham, dan CoinGecko hanya menghitung permintaan yang berhasil (HTTP 200) ke kuota bulanan.

Cara aplikasi menghemat kuota:

1. **Satu lapisan klien di server** (`src/lib/api/client.ts`). Semua panggilan ke penyedia lewat fungsi `cachedCall`, yang membaca API key dari environment variable server dan tidak pernah mengirimnya ke browser.
2. **Penghitung kuota di database.** Tabel `api_usage` mencatat pemakaian per layanan untuk jendela menit, jam, hari, minggu, dan bulan (UTC). Fungsi `api_try_consume` mengecek semua batas sekaligus sebelum panggilan dikirim. Header `X-RateLimit-*` dari penyedia (misalnya Elsevier dan USDA) disimpan di `api_quota_status`, dan balasan HTTP 429 membuat layanan dijeda sampai waktu reset.
3. **Cache di Supabase** (`api_cache`) dengan umur sesuai jenis data: metadata jurnal 14 hari, status Scopus dan data makanan 30 hari, sitasi 7 hari, harga crypto dan saham 5 menit, data intraday 15 menit, dan candle harian sampai pergantian hari UTC.
4. **Permintaan gabungan** bila didukung, misalnya beberapa koin dalam satu panggilan CoinGecko `simple/price`.
5. **Penyedia termurah lebih dulu, lalu cadangan.** Contoh: sitasi diambil dari OpenAlex (gratis per record) lalu Crossref; harga crypto dari CoinGecko lalu Binance; saham dari Twelve Data lalu Finnhub dan Alpha Vantage. Penyedia yang kuotanya di atas 85% dilewati.
6. **Tidak ada panggilan di latar belakang.** Data hanya diambil saat halaman dibuka atau tombol segarkan ditekan. Pencarian jurnal dan makanan memakai debounce dan memeriksa data lokal serta cache lebih dulu.
7. **Kuota habis bukan galat.** Bila kuota habis atau penyedia menolak, aplikasi menampilkan data cache terakhir beserta waktu pembaruannya dan pesan yang jelas.
8. **Panel kuota** di halaman Pengaturan menampilkan sisa kuota setiap API. Cron harian menghapus penghitung yang lebih tua dari 62 hari dan cache yang kedaluwarsa lebih dari 30 hari.

## Keamanan

- Semua halaman dan API wajib login (`src/proxy.ts`), kecuali `/login`, `/auth/callback`, dan endpoint cron yang dilindungi `CRON_SECRET`.
- Pendaftaran dimatikan di tiga lapis: tidak ada halaman daftar, login tautan email memakai `shouldCreateUser: false`, dan trigger database menolak akun kedua.
- `ALLOWED_EMAIL` membatasi email yang boleh masuk.
- Setiap tabel memiliki RLS dengan kebijakan `user_id = auth.uid()`. File di Storage disimpan di bucket privat dengan folder per pengguna.
- Header keamanan (`X-Frame-Options`, `nosniff`, `noindex`) diaktifkan di `next.config.ts`.

## Rencana tahap pengembangan

| Tahap | Isi | Status |
| --- | --- | --- |
| 1 | Fondasi: struktur, sistem desain, layout, login, skema database + RLS, PWA, beranda, pengaturan, deploy | Selesai |
| 2 | Proyek & tugas: list, kanban, timeline Gantt, pomodoro, statistik | Berikutnya |
| 3 | Kalender, habit tracker, target jangka panjang | |
| 4 | Research tracker dengan data jurnal otomatis | |
| 5 | Akademik S2, diet & olahraga | |
| 6 | Trading: watchlist, candlestick, sinyal, backtest, paper trading, jurnal | |
| 7 | Keuangan pribadi | |
| 8 | Jurnal & catatan, daftar bacaan, statistik gabungan, pengingat, CSV, backup | |

> Sinyal trading di aplikasi ini dihasilkan dari indikator teknikal untuk keperluan belajar dan **bukan saran keuangan**.
