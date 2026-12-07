import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/date";
import { shiftMonth } from "@/lib/finance/summary";
import { FinanceClient, type FinanceView } from "./finance-client";

export const metadata: Metadata = { title: "Keuangan" };

const VIEWS: FinanceView[] = ["transaksi", "anggaran", "akun", "grafik"];

export default async function KeuanganPage({ searchParams }: { searchParams: Promise<{ m?: string; view?: string }> }) {
  const params = await searchParams;
  const today = todayJakarta();
  const current = today.slice(0, 7);
  const month = params.m && /^\d{4}-\d{2}$/.test(params.m) ? params.m : current;
  const since = `${shiftMonth(month, -11)}-01`;
  const supabase = await createClient();
  const [accounts, categories, txnsAll, recent, budgets, profile] = await Promise.all([
    supabase.from("fin_accounts").select("*").order("created_at"),
    supabase.from("fin_categories").select("*").order("kind").order("name"),
    // Semua transaksi (kolom ringan) untuk saldo akun.
    supabase.from("transactions").select("kind, amount, occurred_on, account_id, transfer_account_id, category_id"),
    supabase.from("transactions").select("*").gte("occurred_on", since).order("occurred_on", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("budgets").select("*").eq("month", `${month}-01`),
    supabase.from("profiles").select("currency").maybeSingle(),
  ]);
  const err = [accounts, categories, txnsAll, recent, budgets].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);
  const view = VIEWS.includes(params.view as FinanceView) ? (params.view as FinanceView) : "transaksi";

  return (
    <FinanceClient
      today={today}
      month={month}
      currency={profile.data?.currency ?? "IDR"}
      accounts={accounts.data ?? []}
      categories={categories.data ?? []}
      allTxns={txnsAll.data ?? []}
      txns={recent.data ?? []}
      budgets={budgets.data ?? []}
      initialView={view}
    />
  );
}
