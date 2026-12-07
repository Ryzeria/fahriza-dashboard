"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FlaskConical, Play } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { EmptyState } from "@/components/layout/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/date";
import { formatNumber, formatPercent } from "@/lib/format";
import type { Bar } from "@/lib/trading/indicators";
import { runBacktest, STRATEGY_LABELS, type BacktestResult, type Strategy } from "@/lib/trading/backtest";
import { DEFAULT_FEES, LOT_SIZE, MARKET_LABELS, type Market } from "@/lib/trading/portfolio";
import { priceDecimals, type Watch } from "./shared";

type Kind = Strategy["kind"];

function Metric({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  return (
    <div className="rounded-xl border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("tabular text-lg font-semibold", tone === "up" && "text-success", tone === "down" && "text-destructive")}>{value}</p>
    </div>
  );
}

export function BacktestPanel({ items, selected, bars }: { items: Watch[]; selected: Watch | null; bars: Bar[] }) {
  const router = useRouter();
  const market = (selected?.market ?? "idx") as Market;
  const [kind, setKind] = React.useState<Kind>("sma_cross");
  const [p, setP] = React.useState({ fast: "20", slow: "50", period: "14", lower: "30", upper: "70", bbPeriod: "20", mult: "2" });
  const [opt, setOpt] = React.useState({
    capital: market === "idx" ? "10000000" : "10000",
    buyFee: String(DEFAULT_FEES[market].buy),
    sellFee: String(DEFAULT_FEES[market].sell),
  });
  const [result, setResult] = React.useState<BacktestResult | null>(null);

  if (!items.length || !selected) {
    return <EmptyState icon={FlaskConical} title="Belum ada simbol" description="Tambahkan simbol ke watchlist terlebih dahulu." />;
  }
  const dec = priceDecimals(selected.market, bars.at(-1)?.close);

  const strategy = (): Strategy => {
    switch (kind) {
      case "sma_cross":
      case "ema_cross":
        return { kind, fast: Number(p.fast), slow: Number(p.slow) };
      case "rsi":
        return { kind, period: Number(p.period), lower: Number(p.lower), upper: Number(p.upper) };
      case "bollinger":
        return { kind, period: Number(p.bbPeriod), mult: Number(p.mult) };
      default:
        return { kind: "macd" };
    }
  };

  const run = () =>
    setResult(
      runBacktest(bars, strategy(), {
        initialCapital: Number(opt.capital) || 0,
        buyFeePct: Number(opt.buyFee) || 0,
        sellFeePct: Number(opt.sellFee) || 0,
        lotSize: LOT_SIZE[market],
      }),
    );

  const field = (key: keyof typeof p, label: string) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`bt-${key}`} className="text-xs">
        {label}
      </Label>
      <Input id={`bt-${key}`} type="number" value={p[key]} onChange={(e) => setP((s) => ({ ...s, [key]: e.target.value }))} className="h-8" />
    </div>
  );

  const money = (v: number) => `${selected.currency === "IDR" ? "Rp" : "$"}${formatNumber(v, selected.currency === "IDR" ? 0 : 2)}`;

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle>Atur backtest</CardTitle>
          <CardDescription>Long-only pada data harian. Sinyal di penutupan, eksekusi di pembukaan hari berikutnya.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bt-symbol" className="text-xs">
              Simbol
            </Label>
            <Select value={selected.id} onValueChange={(v) => router.push(`/trading?s=${v}&view=backtest`)}>
              <SelectTrigger id="bt-symbol">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {items.map((i) => (
                  <SelectItem key={i.id} value={i.id}>
                    {i.symbol} · {MARKET_LABELS[i.market as Market]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground">
              {bars.length} bar harian{bars.length ? ` (${bars[0].date} sampai ${bars.at(-1)!.date})` : ""}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bt-kind" className="text-xs">
              Strategi
            </Label>
            <Select value={kind} onValueChange={(v) => setKind(v as Kind)}>
              <SelectTrigger id="bt-kind">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(STRATEGY_LABELS) as Kind[]).map((k) => (
                  <SelectItem key={k} value={k}>
                    {STRATEGY_LABELS[k]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(kind === "sma_cross" || kind === "ema_cross") && (
              <>
                {field("fast", "Cepat")}
                {field("slow", "Lambat")}
              </>
            )}
            {kind === "rsi" && (
              <>
                {field("period", "Periode")}
                {field("lower", "Beli <")}
                {field("upper", "Jual >")}
              </>
            )}
            {kind === "bollinger" && (
              <>
                {field("bbPeriod", "Periode")}
                {field("mult", "Deviasi")}
              </>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-3 flex flex-col gap-1.5">
              <Label htmlFor="bt-cap" className="text-xs">
                Modal awal ({selected.currency})
              </Label>
              <Input id="bt-cap" type="number" min={0} value={opt.capital} onChange={(e) => setOpt((o) => ({ ...o, capital: e.target.value }))} className="h-8" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="bt-bf" className="text-xs">
                Fee beli %
              </Label>
              <Input id="bt-bf" type="number" step="0.01" value={opt.buyFee} onChange={(e) => setOpt((o) => ({ ...o, buyFee: e.target.value }))} className="h-8" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="bt-sf" className="text-xs">
                Fee jual %
              </Label>
              <Input id="bt-sf" type="number" step="0.01" value={opt.sellFee} onChange={(e) => setOpt((o) => ({ ...o, sellFee: e.target.value }))} className="h-8" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs">Lot</Label>
              <p className="flex h-8 items-center text-sm text-muted-foreground">{LOT_SIZE[market] || "pecahan"}</p>
            </div>
          </div>
          <Button onClick={run} disabled={bars.length < 30}>
            <Play /> Jalankan
          </Button>
          {bars.length < 30 && <p className="text-xs text-muted-foreground">Butuh minimal 30 bar harian. Buka tab Pasar untuk memuat data.</p>}
        </CardContent>
      </Card>

      {result ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Metric label="Hasil strategi" value={formatPercent(result.totalReturn, 2)} tone={result.totalReturn >= 0 ? "up" : "down"} />
            <Metric label="Beli dan tahan" value={formatPercent(result.buyHoldReturn, 2)} tone={result.buyHoldReturn >= 0 ? "up" : "down"} />
            <Metric label="Penurunan maksimum" value={formatPercent(-result.maxDrawdown, 2)} tone="down" />
            <Metric label="Modal akhir" value={money(result.finalEquity)} />
            <Metric label="Transaksi" value={String(result.trades.length)} />
            <Metric label="Rasio menang" value={result.winRate == null ? "-" : formatPercent(result.winRate, 0)} />
            <Metric label="CAGR" value={result.cagr == null ? "-" : formatPercent(result.cagr, 2)} />
            <Metric label="Sharpe (tahunan)" value={result.sharpe == null ? "-" : formatNumber(result.sharpe, 2)} />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Kurva modal</CardTitle>
              <CardDescription>Strategi dibandingkan dengan beli dan tahan sejak bar pertama. Waktu di pasar {formatPercent(result.exposure, 0)}.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={result.equity} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="date" tickFormatter={(d: string) => formatDate(d, { month: "short", year: "2-digit" })} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} minTickGap={40} />
                    <YAxis tickFormatter={(v: number) => formatNumber(v / (selected.currency === "IDR" ? 1e6 : 1), 1)} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} width={48} />
                    <Tooltip formatter={(v) => money(Number(v))} labelFormatter={(d) => formatDate(String(d))} />
                    <Line name="Strategi" dataKey="equity" stroke="var(--chart-1)" dot={false} strokeWidth={2} />
                    <Line name="Beli dan tahan" dataKey="buyHold" stroke="var(--muted-foreground)" dot={false} strokeDasharray="4 4" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              {selected.currency === "IDR" && <p className="text-[11px] text-muted-foreground">Sumbu kiri dalam juta rupiah.</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Daftar transaksi</CardTitle>
            </CardHeader>
            <CardContent className="scrollbar-thin overflow-x-auto">
              {result.trades.length ? (
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-2 font-medium">Masuk</th>
                      <th className="py-2 text-right font-medium">Harga</th>
                      <th className="py-2 font-medium">Keluar</th>
                      <th className="py-2 text-right font-medium">Harga</th>
                      <th className="py-2 text-right font-medium">Jumlah</th>
                      <th className="py-2 text-right font-medium">Hasil</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.trades.map((t) => (
                      <tr key={t.entryDate} className="border-b last:border-0">
                        <td className="py-1.5">{t.entryDate}</td>
                        <td className="tabular py-1.5 text-right">{formatNumber(t.entryPrice, dec)}</td>
                        <td className="py-1.5">{t.exitDate ?? "masih terbuka"}</td>
                        <td className="tabular py-1.5 text-right">{t.exitPrice != null ? formatNumber(t.exitPrice, dec) : "-"}</td>
                        <td className="tabular py-1.5 text-right">{formatNumber(t.quantity, market === "crypto" ? 6 : 0)}</td>
                        <td className={cn("tabular py-1.5 text-right", (t.returnPct ?? 0) >= 0 ? "text-success" : "text-destructive")}>
                          {t.returnPct != null ? formatPercent(t.returnPct, 2) : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="text-sm text-muted-foreground">Strategi tidak menghasilkan transaksi pada data ini.</p>
              )}
            </CardContent>
          </Card>
          <p className="text-xs text-muted-foreground">Hasil masa lalu tidak menjamin hasil di masa depan. Bukan nasihat keuangan.</p>
        </div>
      ) : (
        <EmptyState icon={FlaskConical} title="Belum ada hasil" description="Pilih strategi dan parameter, lalu jalankan backtest." />
      )}
    </div>
  );
}
