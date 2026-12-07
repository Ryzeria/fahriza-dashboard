"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { emptyToNull, fail, zodMessage, type ActionResult } from "@/lib/actions";
import { createClient, requireUser } from "@/lib/supabase/server";
import { normalizeIdxSymbol, portfolioFromTrades } from "@/lib/trading/portfolio";
import { COINGECKO_IDS } from "@/lib/trading/sources";

const uuid = z.uuid("ID tidak valid");
const num = (min: number, msg: string) =>
  z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number({ error: msg }).min(min, msg));
const optNum = z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().nullable());
const optText = (max: number) => z.preprocess(emptyToNull, z.string().trim().max(max).nullable());

function refresh() {
  revalidatePath("/trading");
}

// ---------------------------------------------------------------------------
// Watchlist
// ---------------------------------------------------------------------------
const watchSchema = z.object({
  market: z.enum(["idx", "us", "crypto"]),
  symbol: z.string().trim().min(1, "Simbol wajib diisi").max(20).regex(/^[A-Za-z0-9.\-]+$/, "Simbol hanya huruf, angka, titik, atau strip"),
  name: optText(120),
  alt_symbol: optText(60),
  notes: optText(2000),
});

export async function addWatch(input: z.input<typeof watchSchema>): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  const parsed = watchSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const d = parsed.data;
  let row;
  if (d.market === "idx") {
    const sym = normalizeIdxSymbol(d.symbol);
    row = { market: "idx", asset_type: "stock", symbol: sym.replace(/\.JK$/, ""), provider: "yahoo", provider_symbol: sym, exchange: "IDX", currency: "IDR" };
  } else if (d.market === "us") {
    const sym = d.symbol.toUpperCase();
    row = { market: "us", asset_type: "stock", symbol: sym, provider: "twelvedata", provider_symbol: sym, exchange: "US", currency: "USD" };
  } else {
    const base = d.symbol.toUpperCase().replace(/(USDT|USD)$/, "");
    row = {
      market: "crypto",
      asset_type: "crypto",
      symbol: base,
      provider: "binance",
      provider_symbol: `${base}USDT`,
      exchange: "Binance",
      currency: "USD",
      alt_symbol: d.alt_symbol?.toLowerCase() ?? COINGECKO_IDS[base] ?? null,
    };
  }
  const supabase = await createClient();
  const { data: last } = await supabase.from("watchlist").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await supabase
    .from("watchlist")
    .insert({ alt_symbol: null, ...row, name: d.name, notes: d.notes, sort_order: (last?.sort_order ?? 0) + 1 })
    .select("id")
    .single();
  if (error) return fail(error.code === "23505" ? "Simbol ini sudah ada di watchlist" : error.message);
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function updateWatch(id: string, input: { name?: string | null; notes?: string | null; alt_symbol?: string | null }): Promise<ActionResult> {
  await requireUser();
  const parsed = z.object({ id: uuid, name: optText(120), notes: optText(2000), alt_symbol: optText(60) }).safeParse({ id, ...input });
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const { id: _id, ...patch } = parsed.data;
  void _id;
  const supabase = await createClient();
  const { error } = await supabase.from("watchlist").update(patch).eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function deleteWatch(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("watchlist").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Impor CSV harga harian (cadangan manual)
// ---------------------------------------------------------------------------
const barSchema = z.object({
  date: z.iso.date(),
  open: z.number().positive(),
  high: z.number().positive(),
  low: z.number().positive(),
  close: z.number().positive(),
  volume: z.number().min(0).nullable(),
});

export async function importPriceBars(watchlistId: string, bars: z.input<typeof barSchema>[]): Promise<ActionResult<{ count: number }>> {
  await requireUser();
  if (!uuid.safeParse(watchlistId).success) return fail("ID tidak valid");
  const parsed = z.array(barSchema).min(1, "Tidak ada baris harga yang valid").max(6000, "Maksimal 6.000 baris per impor").safeParse(bars);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const rows = parsed.data.map((b) => ({
    watchlist_id: watchlistId,
    bar_date: b.date,
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
    volume: b.volume,
    source: "csv",
  }));
  for (let i = 0; i < rows.length; i += 1000) {
    const { error } = await supabase.from("price_bars").upsert(rows.slice(i, i + 1000), { onConflict: "watchlist_id,bar_date" });
    if (error) return fail(error.message);
  }
  refresh();
  return { ok: true, data: { count: rows.length } };
}

export async function clearPriceBars(watchlistId: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(watchlistId).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("price_bars").delete().eq("watchlist_id", watchlistId);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Paper trading
// ---------------------------------------------------------------------------
const accountSchema = z.object({
  name: z.string().trim().min(1, "Nama akun wajib diisi").max(80),
  market: z.enum(["idx", "us", "crypto"]),
  starting_cash: num(0, "Modal awal tidak valid"),
});

export async function saveAccount(id: string | null, input: z.input<typeof accountSchema>): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const row = { ...parsed.data, base_currency: parsed.data.market === "idx" ? "IDR" : "USD" };
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("paper_accounts").update(row).eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true, data: { id } };
  }
  const { data, error } = await supabase.from("paper_accounts").insert(row).select("id").single();
  if (error) return fail(error.message);
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function deleteAccount(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("paper_accounts").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

const tradeSchema = z.object({
  account_id: uuid,
  watchlist_id: z.preprocess(emptyToNull, z.uuid().nullable()),
  symbol: z.string().trim().min(1).max(20),
  side: z.enum(["buy", "sell"]),
  quantity: num(0.00000001, "Jumlah harus lebih dari 0"),
  price: num(0.00000001, "Harga harus lebih dari 0"),
  fee: z.preprocess((v) => (v === "" || v == null ? 0 : Number(v)), z.number().min(0)),
  executed_at: z.preprocess(emptyToNull, z.iso.datetime({ offset: true }).nullable()),
  note: optText(1000),
});

export async function addTrade(input: z.input<typeof tradeSchema>): Promise<ActionResult> {
  await requireUser();
  const parsed = tradeSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const t = parsed.data;
  const supabase = await createClient();
  const [{ data: account }, { data: trades }] = await Promise.all([
    supabase.from("paper_accounts").select("starting_cash, market").eq("id", t.account_id).single(),
    supabase.from("paper_trades").select("symbol, side, quantity, price, fee, executed_at").eq("account_id", t.account_id),
  ]);
  if (!account) return fail("Akun paper trading tidak ditemukan");
  if (account.market === "idx" && t.quantity % 100 !== 0) return fail("Saham IDX diperdagangkan per lot (kelipatan 100 lembar)");
  const p = portfolioFromTrades(Number(account.starting_cash), trades ?? []);
  if (t.side === "buy" && t.quantity * t.price + t.fee > p.cash + 1e-6) return fail("Kas akun tidak cukup untuk pembelian ini");
  if (t.side === "sell") {
    const held = p.positions.find((x) => x.symbol === t.symbol)?.quantity ?? 0;
    if (t.quantity > held + 1e-9) return fail(`Posisi ${t.symbol} hanya ${held}`);
  }
  const { error } = await supabase.from("paper_trades").insert({ ...t, executed_at: t.executed_at ?? new Date().toISOString() });
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function deleteTrade(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("paper_trades").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Jurnal trading
// ---------------------------------------------------------------------------
const journalSchema = z.object({
  symbol: z.string().trim().min(1, "Simbol wajib diisi").max(20),
  direction: z.enum(["long", "short"]),
  strategy: optText(120),
  entry_at: z.preprocess(emptyToNull, z.iso.datetime({ offset: true }).nullable()),
  exit_at: z.preprocess(emptyToNull, z.iso.datetime({ offset: true }).nullable()),
  entry_price: optNum,
  exit_price: optNum,
  quantity: optNum,
  stop_loss: optNum,
  take_profit: optNum,
  fees: z.preprocess((v) => (v === "" || v == null ? 0 : Number(v)), z.number().min(0)),
  setup: optText(5000),
  emotions: optText(2000),
  lessons: optText(5000),
});

export type JournalInput = z.input<typeof journalSchema>;

export async function saveJournal(id: string | null, input: JournalInput): Promise<ActionResult> {
  await requireUser();
  const parsed = journalSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const d = parsed.data;
  const pnl =
    d.entry_price != null && d.exit_price != null && d.quantity != null
      ? Math.round(((d.exit_price - d.entry_price) * d.quantity * (d.direction === "long" ? 1 : -1) - d.fees) * 100) / 100
      : null;
  const row = { ...d, symbol: d.symbol.toUpperCase(), pnl };
  const supabase = await createClient();
  const { error } = id ? await supabase.from("trade_journal").update(row).eq("id", id) : await supabase.from("trade_journal").insert(row);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function deleteJournalEntry(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("trade_journal").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}
