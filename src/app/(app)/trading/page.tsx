import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { marketOrder } from "@/lib/trading/portfolio";
import { symbolData, watchlistQuotes } from "@/lib/trading/market";
import { TradingClient, type TradingView } from "./trading-client";

export const metadata: Metadata = { title: "Trading" };

const VIEWS: TradingView[] = ["pasar", "backtest", "paper", "jurnal"];

export default async function TradingPage({
  searchParams,
}: {
  searchParams: Promise<{ s?: string; view?: string; refresh?: string }>;
}) {
  const params = await searchParams;
  const force = params.refresh === "1";
  const supabase = await createClient();
  const [watch, accounts, trades, journal] = await Promise.all([
    supabase.from("watchlist").select("*").order("sort_order"),
    supabase.from("paper_accounts").select("*").order("created_at"),
    supabase.from("paper_trades").select("*").order("executed_at", { ascending: false }),
    supabase.from("trade_journal").select("*").order("entry_at", { ascending: false, nullsFirst: false }).limit(300),
  ]);
  const err = [watch, accounts, trades, journal].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  // Saham IDX didahulukan dalam urutan tampilan.
  const items = (watch.data ?? []).sort((a, b) => marketOrder(a.market) - marketOrder(b.market) || a.sort_order - b.sort_order);
  const selected = items.find((i) => i.id === params.s) ?? items[0] ?? null;
  const view = VIEWS.includes(params.view as TradingView) ? (params.view as TradingView) : "pasar";

  // Detail dulu agar chart simbol terpilih masuk cache, lalu daftar kuotasi memakai cache yang sama.
  const detail = selected ? await symbolData(selected, { force }) : null;
  const quotes = items.length ? await watchlistQuotes(items, { force, freshIds: selected ? [selected.id] : [] }) : {};

  return (
    <TradingClient
      items={items}
      quotes={quotes}
      selectedId={selected?.id ?? null}
      detail={detail}
      accounts={accounts.data ?? []}
      trades={trades.data ?? []}
      journal={journal.data ?? []}
      initialView={view}
    />
  );
}
