import type { Metadata } from "next";
import { CheckCircle2, CircleDashed, ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient, requireUser } from "@/lib/supabase/server";
import { ProfileForm } from "./profile-form";
import { QuotaPanel } from "./quota-panel";

export const metadata: Metadata = { title: "Pengaturan" };

const INTEGRATIONS: { env: string; name: string; purpose: string; url: string }[] = [
  {
    env: "SUPABASE_SERVICE_ROLE_KEY",
    name: "Supabase service role",
    purpose: "Pengingat terjadwal dan backup",
    url: "https://supabase.com/dashboard",
  },
  {
    env: "CRON_SECRET",
    name: "Cron secret",
    purpose: "Mengamankan pekerjaan terjadwal",
    url: "https://vercel.com/docs/cron-jobs/manage-cron-jobs",
  },
  {
    env: "ELSEVIER_API_KEY",
    name: "Elsevier Scopus",
    purpose: "Cek jurnal terindeks Scopus",
    url: "https://dev.elsevier.com/",
  },
  {
    env: "USDA_FDC_API_KEY",
    name: "USDA FoodData Central",
    purpose: "Pencarian data gizi",
    url: "https://fdc.nal.usda.gov/api-key-signup",
  },
  {
    env: "TWELVE_DATA_API_KEY",
    name: "Twelve Data",
    purpose: "Harga saham dan IDX",
    url: "https://twelvedata.com/pricing",
  },
  {
    env: "ALPHA_VANTAGE_API_KEY",
    name: "Alpha Vantage",
    purpose: "Cadangan data saham",
    url: "https://www.alphavantage.co/support/#api-key",
  },
  { env: "FINNHUB_API_KEY", name: "Finnhub", purpose: "Kuotasi saham", url: "https://finnhub.io/register" },
  {
    env: "COINGECKO_DEMO_API_KEY",
    name: "CoinGecko Demo",
    purpose: "Harga crypto",
    url: "https://www.coingecko.com/en/api/pricing",
  },
  {
    env: "OPENALEX_API_KEY",
    name: "OpenAlex (opsional)",
    purpose: "Menaikkan anggaran pencarian jurnal dari US$0,01 ke US$1 per hari",
    url: "https://openalex.org/settings/api",
  },
];

export default async function SettingsPage() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Pengaturan" description="Profil, satuan, preferensi, dan status integrasi API." />

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <ProfileForm
          values={{
            full_name: profile?.full_name ?? null,
            sex: profile?.sex ?? null,
            birth_date: profile?.birth_date ?? null,
            height_cm: profile?.height_cm ?? null,
            activity_level: profile?.activity_level ?? "sedentary",
            goal_weight_kg: profile?.goal_weight_kg ?? null,
            weekly_weight_change_kg: profile?.weekly_weight_change_kg ?? 0,
            calorie_target_override: profile?.calorie_target_override ?? null,
            water_target_ml: profile?.water_target_ml ?? 2500,
            currency: profile?.currency ?? "IDR",
            weight_unit: profile?.weight_unit ?? "kg",
            energy_unit: profile?.energy_unit ?? "kcal",
            week_starts_on: profile?.week_starts_on ?? 1,
            pomodoro_work_min: profile?.pomodoro_work_min ?? 25,
            pomodoro_break_min: profile?.pomodoro_break_min ?? 5,
            email_reminders: profile?.email_reminders ?? true,
            reminder_hours_before: profile?.reminder_hours_before ?? 24,
          }}
        />

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Akun</CardTitle>
              <CardDescription>Aplikasi ini hanya untuk satu pengguna.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Email</span>
                <span className="truncate font-medium">{user.email}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Zona waktu</span>
                <span className="font-medium">Asia/Jakarta (WIB)</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Status integrasi API</CardTitle>
              <CardDescription>
                Kunci disimpan sebagai environment variable di Vercel dan file .env.local, tidak pernah di database
                publik atau repo.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col divide-y">
                {INTEGRATIONS.map((i) => {
                  const configured = Boolean(process.env[i.env]);
                  return (
                    <li key={i.env} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      {configured ? (
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                      ) : (
                        <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      )}
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{i.name}</span>
                          <Badge variant={configured ? "success" : "secondary"}>{configured ? "Aktif" : "Belum"}</Badge>
                        </div>
                        <span className="text-xs text-muted-foreground">{i.purpose}</span>
                        <code className="truncate font-mono text-[11px] text-muted-foreground">{i.env}</code>
                      </div>
                      {!configured && (
                        <a
                          href={i.url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                          aria-label={`Daftar ${i.name}`}
                        >
                          <ExternalLink className="size-4" />
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>

      <QuotaPanel />
    </div>
  );
}
