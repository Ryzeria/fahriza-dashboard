import type { Metadata } from "next";
import { AlertTriangle, LockKeyhole } from "lucide-react";
import { LoginForm } from "./login-form";
import { LogoMark } from "@/components/layout/logo";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const configured = isSupabaseConfigured();

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden p-4">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_40rem_at_20%_-10%,color-mix(in_oklch,var(--primary)_14%,transparent),transparent),radial-gradient(50rem_30rem_at_100%_110%,color-mix(in_oklch,var(--chart-2)_12%,transparent),transparent)]"
      />
      <div className="w-full max-w-[400px] animate-fade-in">
        <div className="mb-8 flex flex-col items-center gap-4 text-center">
          <LogoMark className="size-12 rounded-2xl [&_svg]:size-6" />
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-bold">Selamat datang kembali</h1>
            <p className="text-sm text-muted-foreground">Masuk ke dashboard pribadimu</p>
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-6 shadow-card sm:p-7">
          {!configured ? (
            <div className="flex gap-3 rounded-xl bg-warning/10 p-4 text-sm">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
              <div className="flex flex-col gap-1">
                <p className="font-medium">Aplikasi belum terhubung ke Supabase</p>
                <p className="text-muted-foreground">
                  Isi <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
                  <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> di environment variable, lalu
                  deploy ulang. Panduan lengkap ada di README.
                </p>
              </div>
            </div>
          ) : (
            <LoginForm
              next={next ?? "/"}
              callbackError={error === "auth" ? "Tautan masuk tidak valid atau kedaluwarsa." : undefined}
            />
          )}
        </div>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <LockKeyhole className="size-3.5" /> Akses pribadi. Pendaftaran akun baru dinonaktifkan.
        </p>
      </div>
    </main>
  );
}
