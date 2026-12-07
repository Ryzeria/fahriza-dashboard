"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/layout/empty-state";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { formatDateTime, formatNumber, formatPercent } from "@/lib/format";
import { splitDueAt } from "@/lib/tasks/dates";
import type { Row } from "@/lib/supabase/types";
import { deleteJournalEntry, saveJournal } from "./actions";
import type { Watch } from "./shared";

type Entry = Row<"trade_journal">;

const toLocal = (iso: string | null) => {
  if (!iso) return "";
  const { date, time } = splitDueAt(iso);
  return date ? `${date}T${time || "23:59"}` : "";
};
const fromLocal = (v: string) => (v ? new Date(`${v}:00+07:00`).toISOString() : null);
const s = (v: unknown) => (v == null ? "" : String(v));

function EntryDialog({ entry, items, open, onOpenChange }: { entry: Entry | null; items: Watch[]; open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = React.useTransition();
  const [f, setF] = React.useState({
    symbol: entry?.symbol ?? items[0]?.symbol ?? "",
    direction: entry?.direction ?? "long",
    strategy: entry?.strategy ?? "",
    entry_at: toLocal(entry?.entry_at ?? null),
    exit_at: toLocal(entry?.exit_at ?? null),
    entry_price: s(entry?.entry_price),
    exit_price: s(entry?.exit_price),
    quantity: s(entry?.quantity),
    stop_loss: s(entry?.stop_loss),
    take_profit: s(entry?.take_profit),
    fees: s(entry?.fees ?? 0),
    setup: entry?.setup ?? "",
    emotions: entry?.emotions ?? "",
    lessons: entry?.lessons ?? "",
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveJournal(entry?.id ?? null, {
        ...f,
        direction: f.direction === "short" ? "short" : "long",
        entry_at: fromLocal(f.entry_at),
        exit_at: fromLocal(f.exit_at),
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(entry ? "Catatan diperbarui" : "Catatan ditambahkan");
      onOpenChange(false);
      router.refresh();
    });
  };
  const remove = async () => {
    if (!entry || !(await confirm({ title: "Hapus catatan jurnal ini?", confirmLabel: "Hapus" }))) return;
    const res = await deleteJournalEntry(entry.id);
    if (!res.ok) return void toast.error(res.error);
    toast.success("Catatan dihapus");
    onOpenChange(false);
    router.refresh();
  };

  const num = (k: "entry_price" | "exit_price" | "quantity" | "stop_loss" | "take_profit" | "fees", label: string) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`j-${k}`}>{label}</Label>
      <Input id={`j-${k}`} type="number" step="any" min={0} value={f[k]} onChange={(e) => set(k, e.target.value)} />
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{entry ? "Ubah catatan trading" : "Catatan trading baru"}</DialogTitle>
          <DialogDescription>Laba/rugi dihitung otomatis dari harga masuk, harga keluar, jumlah, dan biaya.</DialogDescription>
        </DialogHeader>
        <form id="journal-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="j-symbol">Simbol</Label>
            <Input id="j-symbol" value={f.symbol} onChange={(e) => set("symbol", e.target.value.toUpperCase())} required maxLength={20} list="journal-symbols" className="font-mono" />
            <datalist id="journal-symbols">
              {items.map((i) => (
                <option key={i.id} value={i.symbol} />
              ))}
            </datalist>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="j-dir">Arah</Label>
            <Select value={f.direction} onValueChange={(v) => set("direction", v)}>
              <SelectTrigger id="j-dir">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="long">Long (beli)</SelectItem>
                <SelectItem value="short">Short (jual)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="j-strategy">Strategi</Label>
            <Input id="j-strategy" value={f.strategy} onChange={(e) => set("strategy", e.target.value)} maxLength={120} placeholder="Breakout, pullback, ..." />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-3 sm:grid sm:grid-cols-2 sm:gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="j-entry-at">Waktu masuk (WIB)</Label>
              <Input id="j-entry-at" type="datetime-local" value={f.entry_at} onChange={(e) => set("entry_at", e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="j-exit-at">Waktu keluar (WIB)</Label>
              <Input id="j-exit-at" type="datetime-local" value={f.exit_at} onChange={(e) => set("exit_at", e.target.value)} />
            </div>
          </div>
          {num("entry_price", "Harga masuk")}
          {num("exit_price", "Harga keluar")}
          {num("quantity", "Jumlah (lembar/unit)")}
          {num("stop_loss", "Stop loss")}
          {num("take_profit", "Take profit")}
          {num("fees", "Biaya total")}
          <div className="flex flex-col gap-1.5 sm:col-span-3">
            <Label htmlFor="j-setup">Setup dan alasan masuk</Label>
            <Textarea id="j-setup" rows={2} value={f.setup} onChange={(e) => set("setup", e.target.value)} maxLength={5000} />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-3">
            <Label htmlFor="j-emotions">Emosi saat trading</Label>
            <Input id="j-emotions" value={f.emotions} onChange={(e) => set("emotions", e.target.value)} maxLength={2000} />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-3">
            <Label htmlFor="j-lessons">Pelajaran</Label>
            <Textarea id="j-lessons" rows={2} value={f.lessons} onChange={(e) => set("lessons", e.target.value)} maxLength={5000} />
          </div>
        </form>
        <DialogFooter className="gap-2 sm:justify-between">
          {entry ? (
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
            <Button type="submit" form="journal-form" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />}
              Simpan
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function JournalPanel({ entries, items }: { entries: Entry[]; items: Watch[] }) {
  const [dialog, setDialog] = React.useState<{ open: boolean; entry: Entry | null; key: number }>({ open: false, entry: null, key: 0 });
  const closed = entries.filter((e) => e.pnl != null);
  const wins = closed.filter((e) => Number(e.pnl) > 0).length;
  const total = closed.reduce((a, e) => a + Number(e.pnl), 0);
  const open = (entry: Entry | null) => setDialog((d) => ({ open: true, entry, key: d.key + 1 }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-4 text-sm">
          <span>
            <span className="text-muted-foreground">Catatan</span> <strong>{entries.length}</strong>
          </span>
          <span>
            <span className="text-muted-foreground">Rasio menang</span> <strong>{closed.length ? formatPercent(wins / closed.length, 0) : "-"}</strong>
          </span>
          <span>
            <span className="text-muted-foreground">Total laba/rugi</span>{" "}
            <strong className={cn(total >= 0 ? "text-success" : "text-destructive")}>{formatNumber(total, 2)}</strong>
          </span>
        </div>
        <Button onClick={() => open(null)}>
          <Plus /> Catatan
        </Button>
      </div>
      {entries.length === 0 ? (
        <EmptyState icon={BookOpen} title="Jurnal trading masih kosong" description="Catat setiap transaksi beserta alasan, emosi, dan pelajarannya agar pola keputusan terlihat." />
      ) : (
        <Card>
          <CardContent className="scrollbar-thin overflow-x-auto pt-5">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-2 font-medium">Masuk</th>
                  <th className="py-2 font-medium">Simbol</th>
                  <th className="py-2 font-medium">Arah</th>
                  <th className="py-2 font-medium">Strategi</th>
                  <th className="py-2 text-right font-medium">Masuk</th>
                  <th className="py-2 text-right font-medium">Keluar</th>
                  <th className="py-2 text-right font-medium">Laba/rugi</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id} className="cursor-pointer border-b last:border-0 hover:bg-muted/40" onClick={() => open(e)}>
                    <td className="py-2 text-xs text-muted-foreground">{e.entry_at ? formatDateTime(e.entry_at) : "-"}</td>
                    <td className="py-2 font-mono font-medium">{e.symbol}</td>
                    <td className="py-2">
                      <Badge variant={e.direction === "long" ? "success" : "destructive"}>{e.direction}</Badge>
                    </td>
                    <td className="max-w-[200px] truncate py-2 text-muted-foreground">{e.strategy ?? "-"}</td>
                    <td className="tabular py-2 text-right">{e.entry_price != null ? formatNumber(Number(e.entry_price), 2) : "-"}</td>
                    <td className="tabular py-2 text-right">{e.exit_price != null ? formatNumber(Number(e.exit_price), 2) : "-"}</td>
                    <td className={cn("tabular py-2 text-right font-medium", Number(e.pnl ?? 0) >= 0 ? "text-success" : "text-destructive")}>
                      {e.pnl != null ? formatNumber(Number(e.pnl), 2) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
      {dialog.open && <EntryDialog key={dialog.key} entry={dialog.entry} items={items} open={dialog.open} onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))} />}
    </div>
  );
}
