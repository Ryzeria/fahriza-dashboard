"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  CandlestickChart,
  FileUp,
  FlaskConical,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { formatDateTime, formatNumber } from "@/lib/format";
import type { Row } from "@/lib/supabase/types";
import type { SymbolData, QuoteInfo } from "@/lib/trading/market";
import { MARKET_LABELS, MARKET_ORDER, parsePriceCsv, type Market } from "@/lib/trading/portfolio";
import { computeSignals, VERDICT_LABELS, type SignalResult } from "@/lib/trading/signals";
import { addWatch, clearPriceBars, deleteWatch, importPriceBars } from "./actions";
import { BacktestPanel } from "./backtest-panel";
import { Change, priceDecimals, type Watch } from "./shared";
import { CandleChart } from "./candle-chart";
import { JournalPanel } from "./journal-panel";
import { PaperPanel } from "./paper-panel";

export type TradingView = "pasar" | "backtest" | "paper" | "jurnal";

const VERDICT_TONE: Record<SignalResult["verdict"], "success" | "info" | "secondary" | "warning" | "destructive"> = {
  strong_buy: "success",
  buy: "info",
  neutral: "secondary",
  sell: "warning",
  strong_sell: "destructive",
};

function AddWatchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [form, setForm] = React.useState({ market: "idx" as Market, symbol: "", name: "", alt_symbol: "" });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await addWatch({ ...form, notes: null });
      if (!res.ok) return void toast.error(res.error);
      toast.success("Ditambahkan ke watchlist");
      onOpenChange(false);
      router.push(`/trading?s=${res.data!.id}`);
    });
  };
  const hint =
    form.market === "idx"
      ? "Kode saham IDX, misalnya BBCA atau TLKM. Akhiran .JK ditambahkan otomatis untuk Yahoo Finance."
      : form.market === "us"
        ? "Ticker bursa AS, misalnya AAPL atau MSFT."
        : "Simbol koin, misalnya BTC atau ETH. Dipasangkan ke USDT di Binance.";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tambah ke watchlist</DialogTitle>
          <DialogDescription>{hint}</DialogDescription>
        </DialogHeader>
        <form id="watch-form" onSubmit={submit} className="grid gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="w-market">Pasar</Label>
            <Select value={form.market} onValueChange={(v) => setForm((f) => ({ ...f, market: v as Market }))}>
              <SelectTrigger id="w-market">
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
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="w-symbol">Simbol</Label>
            <Input id="w-symbol" value={form.symbol} onChange={(e) => setForm((f) => ({ ...f, symbol: e.target.value.toUpperCase() }))} required maxLength={20} autoFocus className="font-mono" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="w-name">Nama (opsional)</Label>
            <Input id="w-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} maxLength={120} />
          </div>
          {form.market === "crypto" && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="w-cg">ID CoinGecko (opsional)</Label>
              <Input id="w-cg" value={form.alt_symbol} onChange={(e) => setForm((f) => ({ ...f, alt_symbol: e.target.value }))} placeholder="bitcoin" maxLength={60} />
              <p className="text-xs text-muted-foreground">Koin populer terisi otomatis. Tanpa ID, harga diambil dari Binance.</p>
            </div>
          )}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button type="submit" form="watch-form" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Tambah
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SymbolDetail({ item, data }: { item: Watch; data: SymbolData }) {
  const router = useRouter();
  const confirm = useConfirm();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const signal = React.useMemo(() => computeSignals(data.bars), [data.bars]);
  const q = data.quote;
  const dec = priceDecimals(item.market, q?.price);

  const importCsv = async (file: File) => {
    try {
      const { bars, skipped } = parsePriceCsv(await file.text());
      if (!bars.length) return void toast.error("Tidak ada baris harga yang valid");
      const ok = await confirm({
        title: `Impor ${bars.length} bar harga harian ${item.symbol}?`,
        description: `Rentang ${bars[0].date} sampai ${bars.at(-1)!.date}${skipped ? `, ${skipped} baris dilewati` : ""}. Data CSV dipakai bila sumber online tidak tersedia, dan tanggal yang sama dari API tetap diutamakan.`,
        confirmLabel: "Impor",
      });
      if (!ok) return;
      setBusy(true);
      const res = await importPriceBars(item.id, bars);
      setBusy(false);
      if (!res.ok) return void toast.error(res.error);
      toast.success(`${res.data!.count} bar diimpor`);
      router.refresh();
    } catch (e) {
      setBusy(false);
      toast.error(e instanceof Error ? e.message : "File CSV tidak bisa dibaca");
    }
  };

  const removeCsv = async () => {
    if (!(await confirm({ title: `Hapus ${data.csvBars} bar CSV ${item.symbol}?`, confirmLabel: "Hapus" }))) return;
    const res = await clearPriceBars(item.id);
    if (!res.ok) return void toast.error(res.error);
    toast.success("Data CSV dihapus");
    router.refresh();
  };

  const remove = async () => {
    if (!(await confirm({ title: `Hapus ${item.symbol} dari watchlist?`, description: "Data CSV simbol ini ikut terhapus.", confirmLabel: "Hapus" }))) return;
    const res = await deleteWatch(item.id);
    if (!res.ok) return void toast.error(res.error);
    toast.success("Dihapus dari watchlist");
    router.push("/trading");
  };

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              {item.symbol}
              <Badge variant="soft">{MARKET_LABELS[item.market as Market]}</Badge>
            </CardTitle>
            <CardDescription>{item.name ?? item.provider_symbol}</CardDescription>
          </div>
          <div className="text-right">
            <p className="tabular text-2xl font-bold">
              {q ? `${item.currency === "IDR" ? "Rp" : "$"}${formatNumber(q.price, dec)}` : "-"}
            </p>
            <Change pct={q?.changePct} className="text-sm" />
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>Sumber: {data.source ?? "-"}</span>
            {data.fetchedAt && <span>· diperbarui {formatDateTime(data.fetchedAt)}</span>}
            {data.stale && <Badge variant="warning">data terakhir</Badge>}
            {data.csvBars > 0 && <span>· {data.csvBars} bar dari CSV</span>}
            <Button variant="ghost" size="sm" className="ml-auto" onClick={() => router.push(`/trading?s=${item.id}&refresh=1`)}>
              <RefreshCw /> Segarkan
            </Button>
          </div>
          {data.notice && (
            <p className="flex items-start gap-2 rounded-lg bg-warning/12 px-3 py-2 text-xs">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" />
              {data.notice}
            </p>
          )}
          {data.bars.length >= 2 ? (
            <CandleChart bars={data.bars} decimals={dec} />
          ) : (
            <EmptyState compact icon={CandlestickChart} title="Belum ada data harga" description="Segarkan, atau impor CSV harga harian sebagai cadangan." />
          )}
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void importCsv(f);
              }}
            />
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <FileUp />}
              Impor CSV harga harian
            </Button>
            {data.csvBars > 0 && (
              <Button variant="ghost" size="sm" onClick={removeCsv}>
                <Trash2 /> Hapus data CSV
              </Button>
            )}
            <Button variant="ghost" size="sm" className="ml-auto text-destructive hover:text-destructive" onClick={remove}>
              <Trash2 /> Hapus dari watchlist
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Format CSV: kolom Date/Tanggal, Open, High, Low, Close (atau Adj Close), dan Volume. Pemisah koma (format Yahoo) atau titik koma
            (format Indonesia).
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Sinyal teknikal</CardTitle>
            <CardDescription>
              Gabungan {signal.components.length} indikator per {signal.asOf ?? "-"}. Bukan nasihat keuangan.
            </CardDescription>
          </div>
          <div className="text-right">
            <Badge variant={VERDICT_TONE[signal.verdict]} className="text-sm">
              {VERDICT_LABELS[signal.verdict]}
            </Badge>
            <p className="tabular mt-1 text-xs text-muted-foreground">skor {formatNumber(signal.score, 2)} dari -1 sampai +1</p>
          </div>
        </CardHeader>
        <CardContent>
          {signal.components.length ? (
            <ul className="flex flex-col divide-y">
              {signal.components.map((c) => (
                <li key={c.key} className="flex items-center gap-3 py-2">
                  <span className="w-24 shrink-0 text-sm font-medium">{c.label}</span>
                  <span className="min-w-0 flex-1 text-xs text-muted-foreground">{c.detail}</span>
                  <div className="relative h-1.5 w-24 shrink-0 rounded-full bg-muted">
                    <span className="absolute top-0 left-1/2 h-1.5 w-px bg-border" />
                    <span
                      className={cn("absolute top-0 h-1.5 rounded-full", c.score >= 0 ? "left-1/2 bg-success" : "right-1/2 bg-destructive")}
                      style={{ width: `${Math.abs(c.score) * 50}%` }}
                    />
                  </div>
                  <span className={cn("tabular w-12 text-right text-xs", c.score > 0 ? "text-success" : c.score < 0 ? "text-destructive" : "text-muted-foreground")}>
                    {c.score > 0 ? "+" : ""}
                    {formatNumber(c.score, 2)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Butuh minimal 30 bar harian untuk menghitung sinyal.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function TradingClient({
  items,
  quotes,
  selectedId,
  detail,
  accounts,
  trades,
  journal,
  initialView,
}: {
  items: Watch[];
  quotes: Record<string, QuoteInfo>;
  selectedId: string | null;
  detail: SymbolData | null;
  accounts: Row<"paper_accounts">[];
  trades: Row<"paper_trades">[];
  journal: Row<"trade_journal">[];
  initialView: TradingView;
}) {
  const router = useRouter();
  const [view, setView] = React.useState<TradingView>(initialView);
  const [adding, setAdding] = React.useState(false);
  const selected = items.find((i) => i.id === selectedId) ?? null;

  // Hapus parameter refresh dari URL agar memuat ulang halaman tidak memaksa panggilan API lagi.
  React.useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has("refresh")) {
      url.searchParams.delete("refresh");
      window.history.replaceState(null, "", url);
    }
  }, []);

  const changeView = (v: string) => {
    setView(v as TradingView);
    const url = new URL(window.location.href);
    url.searchParams.set("view", v);
    window.history.replaceState(null, "", url);
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        className="mb-0 sm:mb-0"
        title="Trading"
        description="Watchlist saham IDX, saham AS, dan crypto dengan sinyal teknikal, backtest, paper trading, dan jurnal."
        actions={
          <>
            <Button variant="outline" onClick={() => router.push(`/trading?${selected ? `s=${selected.id}&` : ""}refresh=1`)}>
              <RefreshCw /> Segarkan harga
            </Button>
            <Button onClick={() => setAdding(true)}>
              <Plus /> Simbol
            </Button>
          </>
        }
      />
      <div className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
        <p>
          <strong className="font-semibold">Bukan nasihat keuangan.</strong> Sinyal, backtest, dan paper trading hanya alat bantu belajar
          analisis teknikal. Data IDX diambil dari endpoint chart Yahoo Finance yang tidak resmi dan bisa tertunda, berubah, atau berhenti
          sewaktu-waktu. Keputusan investasi sepenuhnya tanggung jawab Anda.
        </p>
      </div>

      <Tabs value={view} onValueChange={changeView}>
        <TabsList>
          <TabsTrigger value="pasar">
            <CandlestickChart /> Pasar
          </TabsTrigger>
          <TabsTrigger value="backtest">
            <FlaskConical /> Backtest
          </TabsTrigger>
          <TabsTrigger value="paper">
            <Wallet /> Paper trading
          </TabsTrigger>
          <TabsTrigger value="jurnal">
            <BookOpen /> Jurnal
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pasar">
          {items.length === 0 ? (
            <EmptyState
              icon={CandlestickChart}
              title="Watchlist masih kosong"
              description="Mulai dari saham IDX favorit, misalnya BBCA, BBRI, atau TLKM. Saham AS dan crypto juga bisa dipantau."
              action={
                <Button onClick={() => setAdding(true)}>
                  <Plus /> Simbol
                </Button>
              }
            />
          ) : (
            <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
              <Card className="h-fit">
                <CardContent className="flex flex-col gap-4 pt-5">
                  {MARKET_ORDER.filter((m) => items.some((i) => i.market === m)).map((m) => (
                    <section key={m} className="flex flex-col gap-1">
                      <h3 className="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{MARKET_LABELS[m]}</h3>
                      <ul className="flex flex-col">
                        {items
                          .filter((i) => i.market === m)
                          .map((i) => {
                            const info = quotes[i.id];
                            const q = info?.quote;
                            return (
                              <li key={i.id}>
                                <button
                                  type="button"
                                  onClick={() => router.push(`/trading?s=${i.id}`)}
                                  className={cn(
                                    "flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-accent",
                                    i.id === selectedId && "bg-accent",
                                  )}
                                >
                                  <span className="min-w-0 flex-1">
                                    <span className="block font-mono text-sm font-semibold">{i.symbol}</span>
                                    <span className="block truncate text-[11px] text-muted-foreground">
                                      {info?.signal ? VERDICT_LABELS[info.signal.verdict] : (i.name ?? "")}
                                      {info?.stale ? " · data terakhir" : ""}
                                    </span>
                                  </span>
                                  <span className="text-right">
                                    <span className="tabular block text-sm">{q ? formatNumber(q.price, priceDecimals(i.market, q.price)) : "-"}</span>
                                    <Change pct={q?.changePct} className="text-[11px]" />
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
              {selected && detail ? <SymbolDetail key={selected.id} item={selected} data={detail} /> : null}
            </div>
          )}
        </TabsContent>

        <TabsContent value="backtest">
          <BacktestPanel key={selected?.id ?? "none"} items={items} selected={selected} bars={detail?.bars ?? []} />
        </TabsContent>
        <TabsContent value="paper">
          <PaperPanel items={items} quotes={quotes} accounts={accounts} trades={trades} />
        </TabsContent>
        <TabsContent value="jurnal">
          <JournalPanel entries={journal} items={items} />
        </TabsContent>
      </Tabs>

      {adding && <AddWatchDialog open={adding} onOpenChange={setAdding} />}
    </div>
  );
}
