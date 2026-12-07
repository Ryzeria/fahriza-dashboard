import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Dipanggil Vercel Cron sekali sehari agar project Supabase gratis
 * tidak terjeda karena tidak aktif. Menjalankan query ringan ke database,
 * lalu merapikan penghitung kuota dan cache API yang sudah kedaluwarsa lama.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ error: "Supabase belum dikonfigurasi" }, { status: 500 });

  const supabase = createClient<Database>(url, key, { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc("ping");
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 502 });

  const admin = createAdminClient();
  let cleaned = false;
  if (admin) {
    const now = Date.now();
    const usageCutoff = new Date(now - 62 * 24 * 3600_000).toISOString();
    const cacheCutoff = new Date(now - 30 * 24 * 3600_000).toISOString();
    const [usage, cache] = await Promise.all([
      admin.from("api_usage").delete().lt("window_start", usageCutoff),
      admin.from("api_cache").delete().lt("expires_at", cacheCutoff),
    ]);
    cleaned = !usage.error && !cache.error;
  }

  return NextResponse.json({ ok: true, databaseTime: data, cleaned });
}
