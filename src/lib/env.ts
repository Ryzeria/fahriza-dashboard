/**
 * Akses environment variable yang terpusat.
 * Variabel NEXT_PUBLIC_* aman untuk browser, sisanya hanya untuk server.
 */
export const publicEnv = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "",
};

export function isSupabaseConfigured(): boolean {
  return Boolean(publicEnv.supabaseUrl && publicEnv.supabaseAnonKey);
}

export function allowedEmail(): string | null {
  const value = process.env.ALLOWED_EMAIL?.trim().toLowerCase();
  return value ? value : null;
}
