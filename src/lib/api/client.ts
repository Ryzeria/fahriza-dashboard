import "server-only";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { SERVICES, effectiveLimits, usageRatio, windowStart, type ServiceId, type WindowKind } from "./services";

/**
 * Lapisan tunggal untuk semua panggilan API eksternal.
 * Urutannya: cache yang masih segar, lalu cek kuota di database, lalu panggilan ke penyedia.
 * Bila kuota habis atau penyedia gagal, data cache terakhir dikembalikan beserta waktunya.
 * API key hanya dibaca di sini (server) dan tidak pernah dikirim ke browser.
 */

const TIMEOUT = 9000;

export type ApiOutcome<T> =
  | {
      ok: true;
      data: T;
      service: ServiceId;
      fetchedAt: string;
      source: "live" | "cache" | "stale";
      notice?: string;
    }
  | { ok: false; service: ServiceId; error: string; quota: boolean };

export type FetchResult<T> =
  | { ok: true; data: T; reported?: ReportedQuota }
  | { ok: false; status: number; error: string; reported?: ReportedQuota; retryAfterMs?: number };

export type ReportedQuota = { limit?: number | null; remaining?: number | null; resetAt?: Date | null };

/** API key dari environment variable dengan nama persis seperti di konfigurasi. */
export function serviceKey(service: ServiceId): string | null {
  const env = SERVICES[service].envKey;
  if (!env) return null;
  const value = process.env[env]?.trim();
  return value ? value : null;
}

export function contactEmail(): string {
  return process.env.ALLOWED_EMAIL?.trim() ?? "";
}

export function userAgent(): string {
  const mail = contactEmail();
  return `fahriza-dashboard/1.0${mail ? ` (mailto:${mail})` : ""}`;
}

/** Ambil JSON dengan batas waktu; tidak pernah melempar galat. */
export async function httpJson<T>(
  url: string,
  init: RequestInit = {},
): Promise<{ status: number; data: T | null; headers: Headers | null }> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: { Accept: "application/json", "User-Agent": userAgent(), ...init.headers },
      signal: AbortSignal.timeout(TIMEOUT),
      cache: "no-store",
    });
    const text = await res.text();
    let data: T | null = null;
    try {
      data = text ? (JSON.parse(text) as T) : null;
    } catch {
      data = null;
    }
    return { status: res.status, data, headers: res.headers };
  } catch {
    return { status: 0, data: null, headers: null };
  }
}

function numberHeader(headers: Headers | null, name: string): number | null {
  const raw = headers?.get(name);
  if (raw == null || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/** Membaca header kuota standar (X-RateLimit-*) bila penyedia mengirimkannya. */
export function reportedFromHeaders(headers: Headers | null): ReportedQuota | undefined {
  const limit = numberHeader(headers, "x-ratelimit-limit");
  const remaining = numberHeader(headers, "x-ratelimit-remaining");
  const reset = numberHeader(headers, "x-ratelimit-reset");
  if (limit == null && remaining == null) return undefined;
  let resetAt: Date | null = null;
  if (reset != null) resetAt = new Date(reset > 1e12 ? reset : reset > 1e9 ? reset * 1000 : Date.now() + reset * 1000);
  return { limit, remaining, resetAt };
}

function describeReset(window: string, resetAt?: string | null): string {
  const when = resetAt ? ` sampai ${formatDateTime(resetAt)}` : "";
  if (window === "provider") return `Penyedia sedang membatasi permintaan${when}.`;
  return `Kuota ${window === "minute" ? "per menit" : window === "hour" ? "per jam" : window === "day" ? "harian" : window === "week" ? "mingguan" : "bulanan"} habis${when}.`;
}

type CallOptions<T> = {
  service: ServiceId;
  cacheKey: string;
  ttlMs: number;
  /** Biaya dalam satuan kuota layanan. Default 1. */
  cost?: number;
  /** Lewati cache segar (tombol segarkan). Cache tetap dipakai bila kuota habis. */
  force?: boolean;
  /** Hanya baca cache (segar atau lama) tanpa memanggil penyedia. */
  cacheOnly?: boolean;
  fetcher: (key: string | null) => Promise<FetchResult<T>>;
};

/** Panggilan API dengan cache, kuota, dan cadangan data lama. */
export async function cachedCall<T>(opts: CallOptions<T>): Promise<ApiOutcome<T>> {
  const { service, cacheKey, ttlMs, force = false } = opts;
  const config = SERVICES[service];
  const key = serviceKey(service);
  const supabase = await createClient();
  const fullKey = `${service}:${cacheKey}`;

  const { data: cached } = await supabase
    .from("api_cache")
    .select("payload, fetched_at, expires_at")
    .eq("cache_key", fullKey)
    .maybeSingle();

  if (cached && !force && new Date(cached.expires_at).getTime() > Date.now()) {
    return { ok: true, data: (cached.payload as { v: T }).v, service, fetchedAt: cached.fetched_at, source: "cache" };
  }

  const stale = (notice: string): ApiOutcome<T> =>
    cached
      ? {
          ok: true,
          data: (cached.payload as { v: T }).v,
          service,
          fetchedAt: cached.fetched_at,
          source: "stale",
          notice: `${notice} Menampilkan data terakhir (${formatDateTime(cached.fetched_at)}).`,
        }
      : { ok: false, service, error: notice, quota: true };

  if (opts.cacheOnly) {
    return cached
      ? { ok: true, data: (cached.payload as { v: T }).v, service, fetchedAt: cached.fetched_at, source: new Date(cached.expires_at).getTime() > Date.now() ? "cache" : "stale" }
      : { ok: false, service, error: "Belum ada data di cache", quota: false };
  }

  if (config.envKey && !config.keyOptional && !key) {
    return cached ? stale(`${config.envKey} belum diisi.`) : { ok: false, service, error: `${config.envKey} belum diisi di pengaturan Vercel.`, quota: false };
  }

  const limits = effectiveLimits(config, Boolean(key));
  const { data: consumed, error: consumeError } = await supabase.rpc("api_try_consume", {
    p_service: service,
    p_cost: opts.cost ?? 1,
    p_limits: limits as unknown as Json,
  });
  if (consumeError) return cached ? stale("Penghitung kuota tidak bisa dibaca.") : { ok: false, service, error: consumeError.message, quota: false };
  const verdict = consumed as { ok: boolean; window?: string; reset_at?: string } | null;
  if (!verdict?.ok) return stale(`${config.name}: ${describeReset(verdict?.window ?? "provider", verdict?.reset_at)}`);

  const result = await opts.fetcher(key);
  await recordReported(service, result);

  if (!result.ok) {
    const limited = result.status === 429;
    const message = limited
      ? `${config.name} menolak karena batas permintaan tercapai.`
      : `${config.name} tidak merespons dengan benar (${result.error}).`;
    if (cached) return stale(message);
    return { ok: false, service, error: message, quota: limited };
  }

  const now = new Date();
  await supabase.from("api_cache").upsert({
    cache_key: fullKey,
    service,
    payload: { v: result.data } as unknown as NonNullable<Json>,
    fetched_at: now.toISOString(),
    expires_at: new Date(now.getTime() + ttlMs).toISOString(),
  });
  return { ok: true, data: result.data, service, fetchedAt: now.toISOString(), source: "live" };
}

async function recordReported<T>(service: ServiceId, result: FetchResult<T>) {
  const reported = result.reported;
  const failed = !result.ok;
  if (!reported && !failed) return;
  const supabase = await createClient();
  let blockedUntil: Date | null = null;
  if (!result.ok && result.status === 429) {
    const fromReset = reported?.resetAt ? reported.resetAt.getTime() - Date.now() : 0;
    blockedUntil = new Date(Date.now() + Math.max(result.retryAfterMs ?? 0, fromReset, 60_000));
  }
  await supabase.from("api_quota_status").upsert({
    service,
    reported_limit: reported?.limit ?? null,
    reported_remaining: reported?.remaining ?? null,
    reset_at: reported?.resetAt?.toISOString() ?? null,
    blocked_until: blockedUntil?.toISOString() ?? null,
    last_error: result.ok ? null : result.error.slice(0, 300),
    updated_at: new Date().toISOString(),
  });
}

export type ServiceUsage = {
  service: ServiceId;
  configured: boolean;
  used: Partial<Record<WindowKind, number>>;
  ratio: number;
  reportedLimit: number | null;
  reportedRemaining: number | null;
  resetAt: string | null;
  blockedUntil: string | null;
  lastError: string | null;
  lastCallAt: string | null;
};

/** Ringkasan pemakaian kuota semua layanan untuk jendela waktu saat ini. */
export async function quotaSnapshot(now = new Date()): Promise<Record<ServiceId, ServiceUsage>> {
  const supabase = await createClient();
  const kinds: WindowKind[] = ["minute", "hour", "day", "week", "month"];
  const starts = kinds.map((k) => windowStart(k, now).toISOString());
  const [{ data: usage }, { data: status }] = await Promise.all([
    supabase.from("api_usage").select("service, window_kind, window_start, used").gte("window_start", starts[4]),
    supabase.from("api_quota_status").select("*"),
  ]);

  const result = {} as Record<ServiceId, ServiceUsage>;
  for (const id of Object.keys(SERVICES) as ServiceId[]) {
    const config = SERVICES[id];
    const key = serviceKey(id);
    const used: Partial<Record<WindowKind, number>> = {};
    for (const row of usage ?? []) {
      if (row.service !== id) continue;
      const kind = row.window_kind as WindowKind;
      if (new Date(row.window_start).getTime() === new Date(starts[kinds.indexOf(kind)]).getTime()) used[kind] = row.used;
    }
    const st = status?.find((s) => s.service === id);
    result[id] = {
      service: id,
      configured: !config.envKey || Boolean(key) || Boolean(config.keyOptional),
      used,
      ratio: usageRatio(effectiveLimits(config, Boolean(key)), used),
      reportedLimit: st?.reported_limit ?? null,
      reportedRemaining: st?.reported_remaining ?? null,
      resetAt: st?.reset_at ?? null,
      blockedUntil: st?.blocked_until && new Date(st.blocked_until) > now ? st.blocked_until : null,
      lastError: st?.last_error ?? null,
      lastCallAt: st?.last_call_at ?? null,
    };
  }
  return result;
}

/** True bila kuota layanan sudah terpakai di atas ambang (default 85%) atau sedang diblokir. */
export async function nearlyExhausted(service: ServiceId, threshold = 0.85): Promise<boolean> {
  const snap = (await quotaSnapshot())[service];
  return !snap.configured || Boolean(snap.blockedUntil) || snap.ratio >= threshold;
}

/** Mencoba beberapa penyedia berurutan; berhenti pada hasil live/cache pertama. */
export async function withFallback<T>(attempts: (() => Promise<ApiOutcome<T>>)[]): Promise<ApiOutcome<T>> {
  let firstStale: ApiOutcome<T> | null = null;
  let lastFail: ApiOutcome<T> | null = null;
  for (const attempt of attempts) {
    const out = await attempt();
    if (out.ok && out.source !== "stale") return out;
    if (out.ok && !firstStale) firstStale = out;
    if (!out.ok) lastFail = out;
  }
  return firstStale ?? lastFail ?? { ok: false, service: "crossref", error: "Tidak ada penyedia yang tersedia", quota: false };
}
