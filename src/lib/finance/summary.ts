/**
 * Perhitungan keuangan pribadi: saldo akun, ringkasan bulanan, anggaran, dan arus kas.
 */

export type Txn = {
  id?: string;
  kind: string; // income | expense | transfer
  amount: number | string;
  occurred_on: string;
  account_id: string | null;
  transfer_account_id: string | null;
  category_id: string | null;
};

export type Account = { id: string; opening_balance: number | string };

/** Saldo setiap akun: saldo awal + pemasukan - pengeluaran - transfer keluar + transfer masuk. */
export function accountBalances(accounts: Account[], txns: Txn[]): Record<string, number> {
  const bal: Record<string, number> = Object.fromEntries(accounts.map((a) => [a.id, Number(a.opening_balance)]));
  for (const t of txns) {
    const amt = Number(t.amount);
    if (t.kind === "income" && t.account_id && t.account_id in bal) bal[t.account_id] += amt;
    if (t.kind === "expense" && t.account_id && t.account_id in bal) bal[t.account_id] -= amt;
    if (t.kind === "transfer") {
      if (t.account_id && t.account_id in bal) bal[t.account_id] -= amt;
      if (t.transfer_account_id && t.transfer_account_id in bal) bal[t.transfer_account_id] += amt;
    }
  }
  for (const k of Object.keys(bal)) bal[k] = Math.round(bal[k] * 100) / 100;
  return bal;
}

/** "2026-12" untuk tanggal YYYY-MM-DD. */
export const monthKey = (date: string) => date.slice(0, 7);

export function monthRange(month: string): { start: string; end: string } {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { start: `${month}-01`, end: `${month}-${String(last).padStart(2, "0")}` };
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Pemasukan, pengeluaran, selisih, dan rasio tabungan untuk satu bulan (transfer tidak dihitung). */
export function monthSummary(txns: Txn[], month: string) {
  let income = 0;
  let expense = 0;
  for (const t of txns) {
    if (monthKey(t.occurred_on) !== month) continue;
    if (t.kind === "income") income += Number(t.amount);
    if (t.kind === "expense") expense += Number(t.amount);
  }
  const net = income - expense;
  return { income, expense, net, savingsRate: income > 0 ? net / income : null };
}

/** Pengeluaran per kategori dalam satu bulan, urut terbesar. */
export function expenseByCategory(txns: Txn[], month: string): { categoryId: string | null; amount: number }[] {
  const map = new Map<string | null, number>();
  for (const t of txns) {
    if (t.kind !== "expense" || monthKey(t.occurred_on) !== month) continue;
    map.set(t.category_id, (map.get(t.category_id) ?? 0) + Number(t.amount));
  }
  return [...map.entries()].map(([categoryId, amount]) => ({ categoryId, amount })).sort((a, b) => b.amount - a.amount);
}

export type BudgetStatus = { categoryId: string; budget: number; spent: number; remaining: number; ratio: number; state: "ok" | "warning" | "over" };

/** Status anggaran: aman, hampir habis (>= 80%), atau terlampaui. */
export function budgetStatus(budgets: { category_id: string; amount: number | string }[], txns: Txn[], month: string): BudgetStatus[] {
  const spent = new Map(expenseByCategory(txns, month).map((e) => [e.categoryId, e.amount]));
  return budgets.map((b) => {
    const budget = Number(b.amount);
    const s = spent.get(b.category_id) ?? 0;
    const ratio = budget > 0 ? s / budget : s > 0 ? Infinity : 0;
    return {
      categoryId: b.category_id,
      budget,
      spent: s,
      remaining: budget - s,
      ratio,
      state: ratio > 1 ? "over" : ratio >= 0.8 ? "warning" : "ok",
    };
  });
}

/** Arus kas beberapa bulan terakhir (termasuk bulan `endMonth`). */
export function cashflow(txns: Txn[], endMonth: string, months = 12) {
  return Array.from({ length: months }, (_, i) => shiftMonth(endMonth, i - months + 1)).map((m) => ({ month: m, ...monthSummary(txns, m) }));
}

/** Kategori default yang bisa dibuat pengguna dengan satu klik. */
export const DEFAULT_CATEGORIES: { name: string; kind: "income" | "expense"; color: string }[] = [
  { name: "Gaji", kind: "income", color: "#10b981" },
  { name: "Proyek / honor", kind: "income", color: "#22c55e" },
  { name: "Beasiswa", kind: "income", color: "#06b6d4" },
  { name: "Lainnya", kind: "income", color: "#64748b" },
  { name: "Makan & minum", kind: "expense", color: "#f97316" },
  { name: "Transportasi", kind: "expense", color: "#3b82f6" },
  { name: "Tempat tinggal", kind: "expense", color: "#8b5cf6" },
  { name: "Tagihan & internet", kind: "expense", color: "#6366f1" },
  { name: "Pendidikan", kind: "expense", color: "#0ea5e9" },
  { name: "Kesehatan", kind: "expense", color: "#ef4444" },
  { name: "Belanja", kind: "expense", color: "#ec4899" },
  { name: "Hiburan", kind: "expense", color: "#eab308" },
  { name: "Lainnya", kind: "expense", color: "#64748b" },
];
