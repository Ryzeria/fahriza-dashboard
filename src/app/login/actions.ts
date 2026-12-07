"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { allowedEmail, isSupabaseConfigured } from "@/lib/env";

export type LoginState = { error?: string; message?: string };

const credentialsSchema = z.object({
  email: z.email("Format email tidak valid").transform((v) => v.trim().toLowerCase()),
  password: z.string().min(6, "Kata sandi minimal 6 karakter"),
});

function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "/";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export async function signInWithPassword(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!isSupabaseConfigured()) return { error: "Supabase belum dikonfigurasi. Lihat README." };

  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid" };

  const allowed = allowedEmail();
  if (allowed && parsed.data.email !== allowed) {
    return { error: "Email atau kata sandi salah." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return { error: error.message === "Invalid login credentials" ? "Email atau kata sandi salah." : error.message };
  }

  redirect(safeNext(formData.get("next")));
}

export async function sendMagicLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!isSupabaseConfigured()) return { error: "Supabase belum dikonfigurasi. Lihat README." };

  const parsed = z.email("Format email tidak valid").safeParse(
    String(formData.get("email") ?? "")
      .trim()
      .toLowerCase(),
  );
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Email tidak valid" };

  const allowed = allowedEmail();
  const genericMessage = "Jika email terdaftar, tautan masuk sudah dikirim. Periksa kotak masuk.";
  if (allowed && parsed.data !== allowed) return { message: genericMessage };

  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext(formData.get("next")))}`,
    },
  });
  if (error && error.status === 429) return { error: "Terlalu banyak permintaan. Coba lagi beberapa menit lagi." };
  return { message: genericMessage };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
