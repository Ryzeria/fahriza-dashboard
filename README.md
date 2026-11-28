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
| `RESEND_API_KEY`, `REMINDER_EMAIL_FROM` | Opsional | Email pengingat |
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
| **Resend** | Daftar di [resend.com](https://resend.com/signup), buat kunci di **API Keys**. Tanpa domain sendiri, email hanya bisa dikirim ke alamat akun Resend. |
| Tanpa kunci | Open Food Facts, SCImago (lewat impor CSV), DOAJ, Crossref, OpenAlex, dan data candlestick publik Binance. |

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
