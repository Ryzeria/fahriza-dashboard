"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Copy,
  Landmark,
  Loader2,
  Pencil,
  PiggyBank,
  Plus,
  Receipt,
  Tags,
  Trash2,
  Wallet,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { ColorPicker } from "@/components/layout/color-picker";
import { StatTile } from "@/components/dashboard/stat-tile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/date";
import { formatCurrency, formatPercent } from "@/lib/format";
import type { Row } from "@/lib/supabase/types";
import { accountBalances, budgetStatus, cashflow, expenseByCategory, monthKey, monthSummary, shiftMonth, type Txn } from "@/lib/finance/summary";
import {
  copyBudgets,
  createDefaultCategories,
  deleteAccount,
  deleteBudget,
  deleteCategory,
  deleteTransaction,
  saveAccount,
  saveCategory,
  saveTransaction,
  setBudget,
} from "./actions";

export type FinanceView = "transaksi" | "anggaran" | "akun" | "grafik";
type Account = Row<"fin_accounts">;
type Category = Row<"fin_categories">;
type Transaction = Row<"transactions">;
type Budget = Row<"budgets">;

const ACCOUNT_KINDS: Record<string, string> = {
  cash: "Tunai",
  bank: "Bank",
  ewallet: "E-wallet",
  credit: "Kartu kredit",
  investment: "Investasi",
  other: "Lainnya",
};
const KIND_LABELS: Record<string, string> = { income: "Pemasukan", expense: "Pengeluaran", transfer: "Transfer" };

function monthLabel(m: string) {
  return formatDate(`${m}-01`, { month: "long", year: "numeric" });
}

function TxnDialog({
  open,
  onOpenChange,
  txn,
  accounts,
  categories,
  today,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  txn: Transaction | null;
  accounts: Account[];
  categories: Category[];
  today: string;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = React.useTransition();
  const active = accounts.filter((a) => !a.archived || a.id === txn?.account_id || a.id === txn?.transfer_account_id);
  const [f, setF] = React.useState({
    kind: txn?.kind ?? "expense",
    amount: txn ? String(txn.amount) : "",
    occurred_on: txn?.occurred_on ?? today,
    account_id: txn?.account_id ?? active[0]?.id ?? "",
    transfer_account_id: txn?.transfer_account_id ?? "",
    category_id: txn?.category_id ?? "",
    description: txn?.description ?? "",
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const cats = categories.filter((c) => c.kind === f.kind);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveTransaction(txn?.id ?? null, { ...f, kind: f.kind as "income" | "expense" | "transfer" });
      if (!res.ok) return void toast.error(res.error);
      toast.success(txn ? "Transaksi diperbarui" : "Transaksi dicatat");
      onOpenChange(false);
      router.refresh();
    });
  };
  const remove = async () => {
    if (!txn || !(await confirm({ title: "Hapus transaksi ini?", confirmLabel: "Hapus" }))) return;
    const res = await deleteTransaction(txn.id);
    if (!res.ok) return void toast.error(res.error);
    toast.success("Transaksi dihapus");
    onOpenChange(false);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{txn ? "Ubah transaksi" : "Transaksi baru"}</DialogTitle>
          <DialogDescription>Transfer antarakun tidak dihitung sebagai pemasukan atau pengeluaran.</DialogDescription>
        </DialogHeader>
        <form id="txn-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 sm:col-span-2">
            {(["expense", "income", "transfer"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setF((x) => ({ ...x, kind: k, category_id: "" }))}
                className={cn("rounded-md py-1.5 text-sm font-medium", f.kind === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground")}
              >
                {KIND_LABELS[k]}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="t-amount">Nominal</Label>
            <Input id="t-amount" type="number" min={0} step="any" value={f.amount} onChange={(e) => set("amount", e.target.value)} required autoFocus={!txn} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="t-date">Tanggal</Label>
            <Input id="t-date" type="date" value={f.occurred_on} onChange={(e) => set("occurred_on", e.target.value)} required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="t-account">{f.kind === "transfer" ? "Dari akun" : "Akun"}</Label>
            <Select value={f.account_id} onValueChange={(v) => set("account_id", v)}>
              <SelectTrigger id="t-account">
                <SelectValue placeholder="Pilih akun" />
              </SelectTrigger>
              <SelectContent>
                {active.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {f.kind === "transfer" ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="t-to">Ke akun</Label>
              <Select value={f.transfer_account_id} onValueChange={(v) => set("transfer_account_id", v)}>
                <SelectTrigger id="t-to">
                  <SelectValue placeholder="Pilih akun" />
                </SelectTrigger>
                <SelectContent>
                  {active
                    .filter((a) => a.id !== f.account_id)
                    .map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Label htmlFor="t-cat">Kategori</Label>
              <Select value={f.category_id} onValueChange={(v) => set("category_id", v)}>
                <SelectTrigger id="t-cat">
                  <SelectValue placeholder="Pilih kategori" />
                </SelectTrigger>
                <SelectContent>
                  {cats.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <span className="size-2 rounded-full" style={{ backgroundColor: c.color }} />
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="t-desc">Keterangan</Label>
            <Input id="t-desc" value={f.description} onChange={(e) => set("description", e.target.value)} maxLength={500} />
          </div>
        </form>
        <DialogFooter className="gap-2 sm:justify-between">
          {txn ? (
            <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={remove}>
              <Trash2 /> Hapus
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" form="txn-form" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />}
              Simpan
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AccountDialog({ account, open, onOpenChange }: { account: Account | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [f, setF] = React.useState({
    name: account?.name ?? "",
    kind: account?.kind ?? "bank",
    opening_balance: account ? String(account.opening_balance) : "0",
    archived: account?.archived ?? false,
  });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveAccount(account?.id ?? null, { ...f, kind: f.kind as "bank" });
      if (!res.ok) return void toast.error(res.error);
      toast.success(account ? "Akun diperbarui" : "Akun dibuat");
      onOpenChange(false);
      router.refresh();
    });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{account ? "Ubah akun" : "Akun baru"}</DialogTitle>
          <DialogDescription>Rekening bank, dompet tunai, e-wallet, atau kartu kredit.</DialogDescription>
        </DialogHeader>
        <form id="acc-form" onSubmit={submit} className="grid gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="a-name">Nama</Label>
            <Input id="a-name" value={f.name} onChange={(e) => setF((x) => ({ ...x, name: e.target.value }))} required maxLength={80} autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="a-kind">Jenis</Label>
              <Select value={f.kind} onValueChange={(v) => setF((x) => ({ ...x, kind: v }))}>
                <SelectTrigger id="a-kind">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ACCOUNT_KINDS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="a-open">Saldo awal</Label>
              <Input id="a-open" type="number" step="any" value={f.opening_balance} onChange={(e) => setF((x) => ({ ...x, opening_balance: e.target.value }))} />
            </div>
          </div>
          {account && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={f.archived} onChange={(e) => setF((x) => ({ ...x, archived: e.target.checked }))} className="size-4 accent-[var(--primary)]" />
              Arsipkan (disembunyikan dari pilihan transaksi baru)
            </label>
          )}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button type="submit" form="acc-form" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CategoryDialog({ category, open, onOpenChange }: { category: Category | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [f, setF] = React.useState({ name: category?.name ?? "", kind: category?.kind ?? "expense", color: category?.color ?? "#64748b" });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveCategory(category?.id ?? null, { ...f, kind: f.kind as "income" | "expense" });
      if (!res.ok) return void toast.error(res.error);
      toast.success(category ? "Kategori diperbarui" : "Kategori dibuat");
      onOpenChange(false);
      router.refresh();
    });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{category ? "Ubah kategori" : "Kategori baru"}</DialogTitle>
          <DialogDescription>Kategori pengeluaran bisa diberi anggaran bulanan.</DialogDescription>
        </DialogHeader>
        <form id="cat-form" onSubmit={submit} className="grid gap-4">
          <div className="grid grid-cols-[1fr_150px] gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="c-name">Nama</Label>
              <Input id="c-name" value={f.name} onChange={(e) => setF((x) => ({ ...x, name: e.target.value }))} required maxLength={60} autoFocus />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="c-kind">Jenis</Label>
              <Select value={f.kind} onValueChange={(v) => setF((x) => ({ ...x, kind: v }))}>
                <SelectTrigger id="c-kind">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="expense">Pengeluaran</SelectItem>
                  <SelectItem value="income">Pemasukan</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <ColorPicker value={f.color} onChange={(v) => setF((x) => ({ ...x, color: v }))} />
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button type="submit" form="cat-form" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function BudgetRow({ category, month, budget, spent, currency }: { category: Category; month: string; budget: Budget | null; spent: number; currency: string }) {
  const router = useRouter();
  const [value, setValue] = React.useState(budget ? String(budget.amount) : "");
  const [pending, startTransition] = React.useTransition();
  const amount = budget ? Number(budget.amount) : 0;
  const ratio = amount > 0 ? spent / amount : 0;
  const save = () =>
    startTransition(async () => {
      if (value === "" && budget) {
        const res = await deleteBudget(budget.id);
        if (!res.ok) return void toast.error(res.error);
      } else if (value !== "") {
        const res = await setBudget(category.id, month, value);
        if (!res.ok) return void toast.error(res.error);
      }
      router.refresh();
    });
  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
      <span className="flex w-48 items-center gap-2 text-sm font-medium">
        <span className="size-2.5 rounded-full" style={{ backgroundColor: category.color }} />
        {category.name}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex justify-between text-xs">
          <span className="text-muted-foreground">
            {formatCurrency(spent, currency)}
            {amount > 0 ? ` dari ${formatCurrency(amount, currency)}` : " (tanpa anggaran)"}
          </span>
          {amount > 0 && (
            <span className={cn("tabular", ratio > 1 ? "text-destructive" : ratio >= 0.8 ? "text-warning" : "text-muted-foreground")}>
              {ratio > 1 ? `lebih ${formatCurrency(spent - amount, currency)}` : `sisa ${formatCurrency(amount - spent, currency)}`}
            </span>
          )}
        </div>
        <Progress value={Math.min(100, ratio * 100)} className="h-1.5" indicatorClassName={ratio > 1 ? "bg-destructive" : ratio >= 0.8 ? "bg-warning" : "bg-success"} />
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Input type="number" min={0} step="any" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Anggaran" className="h-8 w-36" aria-label={`Anggaran ${category.name}`} />
        <Button type="submit" size="sm" variant="secondary" disabled={pending}>
          Simpan
        </Button>
      </form>
    </li>
  );
}

export function FinanceClient({
  today,
  month,
  currency,
  accounts,
  categories,
  allTxns,
  txns,
  budgets,
  initialView,
}: {
  today: string;
  month: string;
  currency: string;
  accounts: Account[];
  categories: Category[];
  allTxns: Txn[];
  txns: Transaction[];
  budgets: Budget[];
  initialView: FinanceView;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [view, setView] = React.useState<FinanceView>(initialView);
  const [txnDialog, setTxnDialog] = React.useState<{ open: boolean; txn: Transaction | null; key: number }>({ open: false, txn: null, key: 0 });
  const [accDialog, setAccDialog] = React.useState<{ open: boolean; account: Account | null; key: number }>({ open: false, account: null, key: 0 });
  const [catDialog, setCatDialog] = React.useState<{ open: boolean; category: Category | null; key: number }>({ open: false, category: null, key: 0 });
  const [filter, setFilter] = React.useState("all");

  const fmt = (v: number) => formatCurrency(v, currency);
  const balances = accountBalances(accounts, allTxns);
  const totalBalance = accounts.filter((a) => !a.archived).reduce((s, a) => s + (balances[a.id] ?? 0), 0);
  const summary = monthSummary(txns, month);
  const prevSummary = monthSummary(txns, shiftMonth(month, -1));
  const monthTxns = txns.filter((t) => monthKey(t.occurred_on) === month && (filter === "all" || t.kind === filter));
  const catById = new Map(categories.map((c) => [c.id, c]));
  const accById = new Map(accounts.map((a) => [a.id, a]));
  const byCat = expenseByCategory(txns, month);
  const expenseCats = categories.filter((c) => c.kind === "expense");
  const status = budgetStatus(budgets, txns, month);
  const flow = cashflow(txns, month, 12);
  const goMonth = (m: string) => router.push(`/keuangan?m=${m}&view=${view}`);

  const openTxn = (txn: Transaction | null) => {
    if (!txn && !accounts.length) return void toast.error("Buat akun terlebih dahulu di tab Akun");
    setTxnDialog((d) => ({ open: true, txn, key: d.key + 1 }));
  };
  const changeView = (v: string) => {
    setView(v as FinanceView);
    const url = new URL(window.location.href);
    url.searchParams.set("view", v);
    window.history.replaceState(null, "", url);
  };

  const removeWith = async (title: string, fn: () => Promise<{ ok: boolean; error?: string }>) => {
    if (!(await confirm({ title, confirmLabel: "Hapus" }))) return;
    const res = await fn();
    if (!res.ok) return void toast.error(res.error ?? "Gagal");
    router.refresh();
  };

  // Transaksi dikelompokkan per tanggal.
  const grouped = new Map<string, Transaction[]>();
  for (const t of monthTxns) grouped.set(t.occurred_on, [...(grouped.get(t.occurred_on) ?? []), t]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        className="mb-0 sm:mb-0"
        title="Keuangan"
        description="Pemasukan, pengeluaran, transfer antarakun, anggaran bulanan, dan arus kas."
        actions={
          <>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon" onClick={() => goMonth(shiftMonth(month, -1))} aria-label="Bulan sebelumnya">
                <ChevronLeft />
              </Button>
              <span className="w-36 text-center text-sm font-medium">{monthLabel(month)}</span>
              <Button variant="outline" size="icon" onClick={() => goMonth(shiftMonth(month, 1))} disabled={month >= today.slice(0, 7)} aria-label="Bulan berikutnya">
                <ChevronRight />
              </Button>
            </div>
            <Button onClick={() => openTxn(null)}>
              <Plus /> Transaksi
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Pemasukan" value={fmt(summary.income)} hint={`Bulan lalu ${fmt(prevSummary.income)}`} icon={ArrowDownLeft} tone="success" />
        <StatTile label="Pengeluaran" value={fmt(summary.expense)} hint={`Bulan lalu ${fmt(prevSummary.expense)}`} icon={ArrowUpRight} tone="destructive" />
        <StatTile
          label="Selisih"
          value={fmt(summary.net)}
          hint={summary.savingsRate != null ? `Rasio tabungan ${formatPercent(summary.savingsRate, 0)}` : "Belum ada pemasukan"}
          icon={PiggyBank}
          tone={summary.net >= 0 ? "info" : "warning"}
        />
        <StatTile label="Total saldo" value={fmt(totalBalance)} hint={`${accounts.filter((a) => !a.archived).length} akun aktif`} icon={Wallet} />
      </div>

      <Tabs value={view} onValueChange={changeView}>
        <TabsList>
          <TabsTrigger value="transaksi">
            <Receipt /> Transaksi
          </TabsTrigger>
          <TabsTrigger value="anggaran">
            <PiggyBank /> Anggaran
          </TabsTrigger>
          <TabsTrigger value="akun">
            <Landmark /> Akun & kategori
          </TabsTrigger>
          <TabsTrigger value="grafik">
            <BarChart3 /> Grafik
          </TabsTrigger>
        </TabsList>

        <TabsContent value="transaksi" className="flex flex-col gap-4">
          {!accounts.length ? (
            <EmptyState
              icon={Landmark}
              title="Belum ada akun"
              description="Buat akun (misalnya rekening bank dan dompet tunai) beserta saldo awalnya, lalu mulai catat transaksi."
              action={
                <Button onClick={() => setAccDialog((d) => ({ open: true, account: null, key: d.key + 1 }))}>
                  <Plus /> Akun
                </Button>
              }
            />
          ) : (
            <>
              <div className="flex gap-2">
                {["all", "expense", "income", "transfer"].map((k) => (
                  <Button key={k} size="sm" variant={filter === k ? "default" : "outline"} onClick={() => setFilter(k)}>
                    {k === "all" ? "Semua" : KIND_LABELS[k]}
                  </Button>
                ))}
              </div>
              {monthTxns.length === 0 ? (
                <EmptyState compact icon={Receipt} title={`Belum ada transaksi di ${monthLabel(month)}`} />
              ) : (
                <Card>
                  <CardContent className="flex flex-col gap-4 pt-5">
                    {[...grouped.entries()].map(([d, list]) => (
                      <section key={d}>
                        <h3 className="mb-1 text-xs font-semibold text-muted-foreground">{formatDate(d, { weekday: "long", day: "numeric", month: "long" })}</h3>
                        <ul className="divide-y">
                          {list.map((t) => {
                            const cat = t.category_id ? catById.get(t.category_id) : null;
                            return (
                              <li key={t.id}>
                                <button type="button" onClick={() => openTxn(t)} className="flex w-full items-center gap-3 py-2 text-left hover:bg-muted/40">
                                  <span
                                    className="grid size-8 shrink-0 place-items-center rounded-full text-white"
                                    style={{ backgroundColor: t.kind === "transfer" ? "#64748b" : (cat?.color ?? "#94a3b8") }}
                                  >
                                    {t.kind === "transfer" ? <ArrowLeftRight className="size-4" /> : t.kind === "income" ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm">{t.description || cat?.name || KIND_LABELS[t.kind]}</span>
                                    <span className="block truncate text-xs text-muted-foreground">
                                      {t.kind === "transfer"
                                        ? `${accById.get(t.account_id ?? "")?.name ?? "?"} ke ${accById.get(t.transfer_account_id ?? "")?.name ?? "?"}`
                                        : `${cat?.name ?? "Tanpa kategori"} · ${accById.get(t.account_id ?? "")?.name ?? "-"}`}
                                    </span>
                                  </span>
                                  <span className={cn("tabular text-sm font-medium", t.kind === "income" ? "text-success" : t.kind === "expense" ? "text-foreground" : "text-muted-foreground")}>
                                    {t.kind === "income" ? "+" : t.kind === "expense" ? "-" : ""}
                                    {fmt(Number(t.amount))}
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    ))}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="anggaran">
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Anggaran {monthLabel(month)}</CardTitle>
                <CardDescription>
                  {status.filter((s) => s.state === "over").length} terlampaui, {status.filter((s) => s.state === "warning").length} hampir habis. Kosongkan lalu simpan untuk
                  menghapus anggaran.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  const res = await copyBudgets(shiftMonth(month, -1), month);
                  if (!res.ok) return void toast.error(res.error);
                  toast.success(`${res.data!.count} anggaran disalin`);
                  router.refresh();
                }}
              >
                <Copy /> Salin dari bulan lalu
              </Button>
            </CardHeader>
            <CardContent>
              {expenseCats.length ? (
                <ul className="divide-y">
                  {expenseCats.map((c) => (
                    <BudgetRow
                      key={`${c.id}-${month}-${budgets.find((b) => b.category_id === c.id)?.amount ?? ""}`}
                      category={c}
                      month={month}
                      budget={budgets.find((b) => b.category_id === c.id) ?? null}
                      spent={byCat.find((x) => x.categoryId === c.id)?.amount ?? 0}
                      currency={currency}
                    />
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Buat kategori pengeluaran di tab Akun & kategori.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="akun" className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Akun</CardTitle>
                <CardDescription>Saldo = saldo awal ditambah semua transaksi.</CardDescription>
              </div>
              <Button size="sm" onClick={() => setAccDialog((d) => ({ open: true, account: null, key: d.key + 1 }))}>
                <Plus /> Akun
              </Button>
            </CardHeader>
            <CardContent>
              {accounts.length ? (
                <ul className="divide-y">
                  {accounts.map((a) => (
                    <li key={a.id} className={cn("flex items-center gap-3 py-2", a.archived && "opacity-60")}>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{a.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {ACCOUNT_KINDS[a.kind]}
                          {a.archived ? " · diarsipkan" : ""}
                        </span>
                      </span>
                      <span className={cn("tabular text-sm font-semibold", (balances[a.id] ?? 0) < 0 && "text-destructive")}>{fmt(balances[a.id] ?? 0)}</span>
                      <Button variant="ghost" size="icon-sm" onClick={() => setAccDialog((d) => ({ open: true, account: a, key: d.key + 1 }))} aria-label={`Ubah ${a.name}`}>
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => removeWith(`Hapus akun ${a.name}?`, () => deleteAccount(a.id))}
                        aria-label={`Hapus ${a.name}`}
                      >
                        <Trash2 />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Belum ada akun.</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Kategori</CardTitle>
                <CardDescription>{categories.length} kategori</CardDescription>
              </div>
              <div className="flex gap-2">
                {categories.length === 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const res = await createDefaultCategories();
                      if (!res.ok) return void toast.error(res.error);
                      toast.success(`${res.data!.count} kategori dibuat`);
                      router.refresh();
                    }}
                  >
                    <Tags /> Kategori umum
                  </Button>
                )}
                <Button size="sm" onClick={() => setCatDialog((d) => ({ open: true, category: null, key: d.key + 1 }))}>
                  <Plus /> Kategori
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {(["expense", "income"] as const).map((k) => (
                <section key={k} className="mb-3">
                  <h3 className="mb-1 text-xs font-semibold text-muted-foreground">{KIND_LABELS[k]}</h3>
                  <ul className="flex flex-wrap gap-2">
                    {categories
                      .filter((c) => c.kind === k)
                      .map((c) => (
                        <li key={c.id} className="flex items-center gap-1 rounded-full border py-0.5 pr-1 pl-2.5 text-sm">
                          <span className="size-2 rounded-full" style={{ backgroundColor: c.color }} />
                          <button type="button" onClick={() => setCatDialog((d) => ({ open: true, category: c, key: d.key + 1 }))} className="hover:underline">
                            {c.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeWith(`Hapus kategori ${c.name}?`, () => deleteCategory(c.id))}
                            className="rounded-full p-0.5 text-muted-foreground hover:text-destructive"
                            aria-label={`Hapus kategori ${c.name}`}
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </li>
                      ))}
                  </ul>
                </section>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="grafik" className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Arus kas 12 bulan</CardTitle>
              <CardDescription>Pemasukan dan pengeluaran per bulan (transfer tidak dihitung).</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={flow} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="month" tickFormatter={(m: string) => formatDate(`${m}-01`, { month: "short" })} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
                    <YAxis tickFormatter={(v: number) => (currency === "IDR" ? `${Math.round(v / 1e6)}jt` : String(v))} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} width={44} />
                    <Tooltip formatter={(v) => fmt(Number(v))} labelFormatter={(m) => monthLabel(String(m))} cursor={{ fill: "var(--accent)", opacity: 0.5 }} />
                    <Bar name="Pemasukan" dataKey="income" fill="var(--success)" radius={[4, 4, 0, 0]} maxBarSize={22} />
                    <Bar name="Pengeluaran" dataKey="expense" fill="var(--destructive)" radius={[4, 4, 0, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Pengeluaran per kategori</CardTitle>
              <CardDescription>{monthLabel(month)}</CardDescription>
            </CardHeader>
            <CardContent>
              {byCat.length ? (
                <ul className="flex flex-col gap-3">
                  {byCat.map((b) => {
                    const c = b.categoryId ? catById.get(b.categoryId) : null;
                    const pct = summary.expense ? b.amount / summary.expense : 0;
                    return (
                      <li key={b.categoryId ?? "none"} className="flex flex-col gap-1">
                        <div className="flex justify-between text-sm">
                          <span className="flex items-center gap-2">
                            <span className="size-2.5 rounded-full" style={{ backgroundColor: c?.color ?? "#94a3b8" }} />
                            {c?.name ?? "Tanpa kategori"}
                          </span>
                          <span className="tabular">
                            {fmt(b.amount)} <span className="text-xs text-muted-foreground">({formatPercent(pct, 0)})</span>
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-muted">
                          <div className="h-2 rounded-full" style={{ width: `${pct * 100}%`, backgroundColor: c?.color ?? "#94a3b8" }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Belum ada pengeluaran bulan ini.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {txnDialog.open && (
        <TxnDialog
          key={txnDialog.key}
          open={txnDialog.open}
          onOpenChange={(o) => setTxnDialog((d) => ({ ...d, open: o }))}
          txn={txnDialog.txn}
          accounts={accounts}
          categories={categories}
          today={today}
        />
      )}
      {accDialog.open && <AccountDialog key={accDialog.key} account={accDialog.account} open={accDialog.open} onOpenChange={(o) => setAccDialog((d) => ({ ...d, open: o }))} />}
      {catDialog.open && <CategoryDialog key={catDialog.key} category={catDialog.category} open={catDialog.open} onOpenChange={(o) => setCatDialog((d) => ({ ...d, open: o }))} />}
    </div>
  );
}
