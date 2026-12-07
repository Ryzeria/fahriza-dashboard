"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/layout/empty-state";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatDateTime, formatNumber, formatPercent } from "@/lib/format";
import type { Row } from "@/lib/supabase/types";
import type { QuoteInfo } from "@/lib/trading/market";
import { DEFAULT_FEES, LOT_SIZE, MARKET_LABELS, MARKET_ORDER, portfolioFromTrades, type Market } from "@/lib/trading/portfolio";
import { addTrade, deleteAccount, deleteTrade, saveAccount } from "./actions";
import type { Watch } from "./shared";

type Account = Row<"paper_accounts">;
type Trade = Row<"paper_trades">;

export function PaperPanel({
  items,
  quotes,
  accounts,
  trades,
}: {
  items: Watch[];
  quotes: Record<string, QuoteInfo>;
  accounts: Account[];
  trades: Trade[];
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = React.useTransition();
  const sortedAccounts = [...accounts].sort((a, b) => MARKET_ORDER.indexOf(a.market as Market) - MARKET_ORDER.indexOf(b.market as Market));
  const [accountId, setAccountId] = React.useState(sortedAccounts[0]?.id ?? "");
  const account = accounts.find((a) => a.id === accountId) ?? sortedAccounts[0] ?? null;
  const market = (account?.market ?? "idx") as Market;
  const symbols = items.filter((i) => i.market === market);
  const [newAcc, setNewAcc] = React.useState({ name: "", market: "idx" as Market, starting_cash: "100000000" });
  const [order, setOrder] = React.useState({ watchId: "", side: "buy" as "buy" | "sell", qty: "", price: "", fee: "" });

  const accTrades = account ? trades.filter((t) => t.account_id === account.id) : [];
  const pf = account ? portfolioFromTrades(Number(account.starting_cash), accTrades) : null;
  const priceOf = (symbol: string) => {
    const w = items.find((i) => i.provider_symbol === symbol || i.symbol === symbol);
    return w ? (quotes[w.id]?.quote?.price ?? null) : null;
  };
  const positions = (pf?.positions ?? []).filter((p) => p.quantity > 0);
  const marketValue = positions.reduce((a, p) => a + p.quantity * (priceOf(p.symbol) ?? p.avgCost), 0);
  const equity = (pf?.cash ?? 0) + marketValue;
  const money = (v: number) => `${account?.base_currency === "IDR" ? "Rp" : "$"}${formatNumber(v, account?.base_currency === "IDR" ? 0 : 2)}`;

  const selectedWatch = symbols.find((s) => s.id === order.watchId) ?? symbols[0] ?? null;
  const lot = LOT_SIZE[market];
  const qtyUnits = market === "idx" ? Number(order.qty) * 100 : Number(order.qty);
  const priceNum = Number(order.price || (selectedWatch ? (quotes[selectedWatch.id]?.quote?.price ?? 0) : 0));
  const feeAuto = Math.round(qtyUnits * priceNum * ((order.side === "buy" ? DEFAULT_FEES[market].buy : DEFAULT_FEES[market].sell) / 100) * 100) / 100;

  const createAccount = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveAccount(null, newAcc);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Akun paper trading dibuat");
      setAccountId(res.data!.id);
      setNewAcc((a) => ({ ...a, name: "" }));
      router.refresh();
    });
  };

  const submitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!account || !selectedWatch) return;
    startTransition(async () => {
      const res = await addTrade({
        account_id: account.id,
        watchlist_id: selectedWatch.id,
        symbol: selectedWatch.provider_symbol,
        side: order.side,
        quantity: qtyUnits,
        price: priceNum,
        fee: order.fee === "" ? feeAuto : order.fee,
        executed_at: null,
        note: null,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(`${order.side === "buy" ? "Beli" : "Jual"} ${selectedWatch.symbol} dicatat`);
      setOrder((o) => ({ ...o, qty: "", price: "", fee: "" }));
      router.refresh();
    });
  };

  const removeAccount = async () => {
    if (!account) return;
    if (!(await confirm({ title: `Hapus akun ${account.name}?`, description: "Semua transaksi akun ini ikut terhapus.", confirmLabel: "Hapus" }))) return;
    const res = await deleteAccount(account.id);
    if (!res.ok) return void toast.error(res.error);
    toast.success("Akun dihapus");
    setAccountId("");
    router.refresh();
  };

  const removeTrade = async (t: Trade) => {
    if (!(await confirm({ title: "Hapus transaksi ini?", description: "Posisi dan kas dihitung ulang dari transaksi yang tersisa.", confirmLabel: "Hapus" }))) return;
    const res = await deleteTrade(t.id);
    if (!res.ok) return void toast.error(res.error);
    router.refresh();
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="flex flex-col gap-5">
        <Card>
          <CardHeader>
            <CardTitle>Akun simulasi</CardTitle>
            <CardDescription>Uang virtual untuk berlatih tanpa risiko.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {accounts.length > 0 && (
              <div className="flex gap-2">
                <Select value={account?.id ?? ""} onValueChange={setAccountId}>
                  <SelectTrigger aria-label="Pilih akun">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {sortedAccounts.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name} · {MARKET_LABELS[a.market as Market]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="ghost" size="icon" onClick={removeAccount} aria-label="Hapus akun">
                  <Trash2 />
                </Button>
              </div>
            )}
            <form onSubmit={createAccount} className="grid grid-cols-2 gap-2 border-t pt-3">
              <Input value={newAcc.name} onChange={(e) => setNewAcc((a) => ({ ...a, name: e.target.value }))} placeholder="Nama akun baru" required maxLength={80} className="col-span-2 h-8" aria-label="Nama akun baru" />
              <Select
                value={newAcc.market}
                onValueChange={(v) => setNewAcc((a) => ({ ...a, market: v as Market, starting_cash: v === "idx" ? "100000000" : "10000" }))}
              >
                <SelectTrigger className="h-8" aria-label="Pasar akun">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MARKET_ORDER.map((m) => (
                    <SelectItem key={m} value={m}>
                      {MARKET_LABELS[m]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input type="number" min={0} value={newAcc.starting_cash} onChange={(e) => setNewAcc((a) => ({ ...a, starting_cash: e.target.value }))} className="h-8" aria-label="Modal awal" />
              <Button type="submit" size="sm" variant="secondary" className="col-span-2" disabled={pending}>
                <Plus /> Buat akun
              </Button>
            </form>
          </CardContent>
        </Card>

        {account && (
          <Card>
            <CardHeader>
              <CardTitle>Order</CardTitle>
              <CardDescription>{market === "idx" ? "Jumlah dalam lot (1 lot = 100 lembar)." : "Harga kosong memakai harga terakhir."}</CardDescription>
            </CardHeader>
            <CardContent>
              {symbols.length === 0 ? (
                <p className="text-sm text-muted-foreground">Tambahkan simbol {MARKET_LABELS[market]} ke watchlist dulu.</p>
              ) : (
                <form onSubmit={submitOrder} className="grid grid-cols-2 gap-2">
                  <Select value={selectedWatch?.id ?? ""} onValueChange={(v) => setOrder((o) => ({ ...o, watchId: v, price: "" }))}>
                    <SelectTrigger className="col-span-2" aria-label="Simbol order">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {symbols.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.symbol}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="col-span-2 grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                    {(["buy", "sell"] as const).map((sd) => (
                      <button
                        key={sd}
                        type="button"
                        onClick={() => setOrder((o) => ({ ...o, side: sd }))}
                        className={cn(
                          "rounded-md py-1 text-sm font-medium",
                          order.side === sd ? (sd === "buy" ? "bg-success text-white" : "bg-destructive text-white") : "text-muted-foreground",
                        )}
                      >
                        {sd === "buy" ? "Beli" : "Jual"}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="o-qty" className="text-xs">
                      {market === "idx" ? "Lot" : "Jumlah"}
                    </Label>
                    <Input id="o-qty" type="number" min={0} step={market === "crypto" ? "any" : 1} value={order.qty} onChange={(e) => setOrder((o) => ({ ...o, qty: e.target.value }))} required className="h-8" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="o-price" className="text-xs">
                      Harga
                    </Label>
                    <Input
                      id="o-price"
                      type="number"
                      min={0}
                      step="any"
                      value={order.price}
                      onChange={(e) => setOrder((o) => ({ ...o, price: e.target.value }))}
                      placeholder={selectedWatch ? String(quotes[selectedWatch.id]?.quote?.price ?? "") : ""}
                      className="h-8"
                    />
                  </div>
                  <div className="col-span-2 flex flex-col gap-1">
                    <Label htmlFor="o-fee" className="text-xs">
                      Biaya (otomatis {formatNumber(feeAuto, 2)})
                    </Label>
                    <Input id="o-fee" type="number" min={0} step="any" value={order.fee} onChange={(e) => setOrder((o) => ({ ...o, fee: e.target.value }))} className="h-8" />
                  </div>
                  <p className="col-span-2 text-xs text-muted-foreground">
                    Nilai {money(qtyUnits * priceNum)} {lot === 100 ? `(${formatNumber(qtyUnits)} lembar)` : ""}
                  </p>
                  <Button type="submit" className="col-span-2" disabled={pending || !order.qty || priceNum <= 0}>
                    {pending && <Loader2 className="animate-spin" />}
                    Catat order
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {!account ? (
        <EmptyState icon={Wallet} title="Belum ada akun simulasi" description="Buat akun saham IDX dengan modal virtual, lalu catat order beli dan jual." />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["Nilai akun", money(equity)],
              ["Kas", money(pf!.cash)],
              ["Laba terealisasi", money(pf!.realized)],
              ["Total hasil", formatPercent(Number(account.starting_cash) ? equity / Number(account.starting_cash) - 1 : 0, 2)],
            ].map(([l, v]) => (
              <div key={l} className="rounded-xl border bg-card p-3 shadow-card">
                <p className="text-xs text-muted-foreground">{l}</p>
                <p className="tabular text-lg font-semibold">{v}</p>
              </div>
            ))}
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Posisi terbuka</CardTitle>
              <CardDescription>Nilai pasar memakai harga terakhir watchlist (cache).</CardDescription>
            </CardHeader>
            <CardContent className="scrollbar-thin overflow-x-auto">
              {positions.length ? (
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-2 font-medium">Simbol</th>
                      <th className="py-2 text-right font-medium">Jumlah</th>
                      <th className="py-2 text-right font-medium">Harga rata-rata</th>
                      <th className="py-2 text-right font-medium">Harga terakhir</th>
                      <th className="py-2 text-right font-medium">Laba belum terealisasi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {positions.map((p) => {
                      const last = priceOf(p.symbol);
                      const upnl = last != null ? (last - p.avgCost) * p.quantity : null;
                      return (
                        <tr key={p.symbol} className="border-b last:border-0">
                          <td className="py-1.5 font-mono">{p.symbol.replace(/\.JK$/, "")}</td>
                          <td className="tabular py-1.5 text-right">{formatNumber(p.quantity, market === "crypto" ? 6 : 0)}</td>
                          <td className="tabular py-1.5 text-right">{formatNumber(p.avgCost, 2)}</td>
                          <td className="tabular py-1.5 text-right">{last != null ? formatNumber(last, 2) : "-"}</td>
                          <td className={cn("tabular py-1.5 text-right", (upnl ?? 0) >= 0 ? "text-success" : "text-destructive")}>{upnl != null ? money(upnl) : "-"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <p className="text-sm text-muted-foreground">Belum ada posisi terbuka.</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Riwayat transaksi</CardTitle>
            </CardHeader>
            <CardContent>
              {accTrades.length ? (
                <ul className="divide-y text-sm">
                  {accTrades.map((t) => (
                    <li key={t.id} className="flex items-center gap-3 py-2">
                      <span className={cn("w-10 text-xs font-semibold", t.side === "buy" ? "text-success" : "text-destructive")}>{t.side === "buy" ? "BELI" : "JUAL"}</span>
                      <span className="w-20 font-mono">{t.symbol.replace(/\.JK$/, "")}</span>
                      <span className="tabular flex-1">
                        {formatNumber(Number(t.quantity), market === "crypto" ? 6 : 0)} × {formatNumber(Number(t.price), 2)}
                        <span className="text-xs text-muted-foreground"> · biaya {formatNumber(Number(t.fee), 2)}</span>
                      </span>
                      <span className="text-xs text-muted-foreground">{formatDateTime(t.executed_at)}</span>
                      <Button variant="ghost" size="icon-sm" onClick={() => removeTrade(t)} aria-label="Hapus transaksi">
                        <Trash2 />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Belum ada transaksi di akun ini.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
