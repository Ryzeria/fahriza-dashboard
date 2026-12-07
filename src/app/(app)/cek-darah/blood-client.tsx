"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Droplet, ExternalLink, FileText, Info, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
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
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime, formatNumber } from "@/lib/format";
import { formatDate, todayJakarta } from "@/lib/date";
import { splitDueAt } from "@/lib/tasks/dates";
import type { Row } from "@/lib/supabase/types";
import {
  classify,
  CONTEXT_LABELS,
  DISCLAIMER,
  KIND_LABELS,
  LEVEL_TONE,
  reference,
  type CheckKind,
  type GlucoseContext,
  type Level,
  type Sex,
} from "@/lib/health/blood";
import { deleteCheck, saveCheck } from "./actions";

type Check = Row<"health_checks">;

const BAND_FILL: Record<Level, string> = {
  normal: "var(--success)",
  borderline: "var(--warning)",
  high: "var(--destructive)",
  low: "var(--info)",
};

function nowLocal() {
  const { date, time } = splitDueAt(new Date().toISOString());
  return { date, time: time || "23:59" };
}

function CheckDialog({ check, defaultKind, open, onOpenChange }: { check: Check | null; defaultKind: CheckKind; open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = React.useTransition();
  const init = check ? splitDueAt(check.measured_at) : nowLocal();
  const [f, setF] = React.useState({
    kind: (check?.kind ?? defaultKind) as CheckKind,
    glucose_context: (check?.glucose_context ?? "fasting") as GlucoseContext,
    value: check ? String(check.value_mg_dl) : "",
    date: init.date,
    time: init.time || "07:00",
    notes: check?.notes ?? "",
  });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveCheck(check?.id ?? null, {
        kind: f.kind,
        glucose_context: f.kind === "glucose" ? f.glucose_context : null,
        value_mg_dl: f.value,
        measured_at: new Date(`${f.date}T${f.time}:00+07:00`).toISOString(),
        notes: f.notes,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(check ? "Hasil diperbarui" : "Hasil dicatat");
      onOpenChange(false);
      router.refresh();
    });
  };
  const remove = async () => {
    if (!check || !(await confirm({ title: "Hapus hasil ini?", confirmLabel: "Hapus" }))) return;
    const res = await deleteCheck(check.id);
    if (!res.ok) return void toast.error(res.error);
    toast.success("Hasil dihapus");
    onOpenChange(false);
    router.refresh();
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{check ? "Ubah hasil" : "Catat hasil cek darah"}</DialogTitle>
          <DialogDescription>Satuan mg/dL, waktu dalam WIB.</DialogDescription>
        </DialogHeader>
        <form id="check-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="c-kind">Parameter</Label>
            <Select value={f.kind} onValueChange={(v) => setF((x) => ({ ...x, kind: v as CheckKind }))}>
              <SelectTrigger id="c-kind">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(KIND_LABELS) as CheckKind[]).map((k) => (
                  <SelectItem key={k} value={k}>
                    {KIND_LABELS[k]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {f.kind === "glucose" ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="c-ctx">Kondisi</Label>
              <Select value={f.glucose_context} onValueChange={(v) => setF((x) => ({ ...x, glucose_context: v as GlucoseContext }))}>
                <SelectTrigger id="c-ctx">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(CONTEXT_LABELS) as GlucoseContext[]).map((k) => (
                    <SelectItem key={k} value={k}>
                      {CONTEXT_LABELS[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <span className="hidden sm:block" />
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="c-value">Nilai (mg/dL)</Label>
            <Input id="c-value" type="number" min={0} step="0.1" inputMode="decimal" value={f.value} onChange={(e) => setF((x) => ({ ...x, value: e.target.value }))} required autoFocus={!check} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="c-date">Tanggal</Label>
              <Input id="c-date" type="date" max={todayJakarta()} value={f.date} onChange={(e) => setF((x) => ({ ...x, date: e.target.value }))} required />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="c-time">Jam</Label>
              <Input id="c-time" type="time" value={f.time} onChange={(e) => setF((x) => ({ ...x, time: e.target.value }))} required />
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <Label htmlFor="c-notes">Catatan</Label>
            <Textarea id="c-notes" rows={2} value={f.notes} onChange={(e) => setF((x) => ({ ...x, notes: e.target.value }))} maxLength={1000} placeholder="Makan terakhir, obat, keluhan, alat yang dipakai" />
          </div>
        </form>
        <DialogFooter className="gap-2 sm:justify-between">
          {check ? (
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
            <Button type="submit" form="check-form" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />}
              Simpan
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TrendCard({
  kind,
  ctx,
  rows,
  sex,
  onEdit,
}: {
  kind: CheckKind;
  ctx: GlucoseContext | null;
  rows: Check[];
  sex: Sex | null;
  onEdit: (c: Check) => void;
}) {
  const ref = reference(kind, ctx, sex);
  const sorted = [...rows].sort((a, b) => a.measured_at.localeCompare(b.measured_at));
  const data = sorted.map((r) => ({ t: r.measured_at, v: Number(r.value_mg_dl) }));
  const values = data.map((d) => d.v);
  const bounds = ref.bands.flatMap((b) => [b.min, b.max]).filter((x): x is number => x != null);
  const yMin = Math.max(0, Math.floor(Math.min(...values, ...bounds) * 0.9));
  const yMax = Math.ceil(Math.max(...values, ...bounds) * 1.08);
  const latest = sorted.at(-1);
  const latestBand = latest ? classify(kind, Number(latest.value_mg_dl), ctx, sex) : null;
  const title = kind === "glucose" && ctx ? `${KIND_LABELS[kind]} ${CONTEXT_LABELS[ctx].toLowerCase()}` : KIND_LABELS[kind];

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{ref.summary}</CardDescription>
        </div>
        {latest && latestBand && (
          <div className="shrink-0 text-right">
            <p className="tabular text-2xl font-bold">
              {formatNumber(Number(latest.value_mg_dl), 1)} <span className="text-xs font-normal text-muted-foreground">mg/dL</span>
            </p>
            <Badge variant={LEVEL_TONE[latestBand.level]}>{latestBand.label}</Badge>
          </div>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {data.length >= 2 ? (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                {ref.bands.map((b) => (
                  <ReferenceArea key={b.level + (b.min ?? "")} y1={Math.max(b.min ?? yMin, yMin)} y2={Math.min(b.max ?? yMax, yMax)} fill={BAND_FILL[b.level]} fillOpacity={0.08} ifOverflow="hidden" />
                ))}
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="t" tickFormatter={(t: string) => formatDate(t, { day: "numeric", month: "short" })} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis domain={[yMin, yMax]} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} width={48} />
                <Tooltip formatter={(v) => [`${formatNumber(Number(v), 1)} mg/dL`, title]} labelFormatter={(t) => formatDateTime(String(t))} />
                <Line dataKey="v" stroke="var(--chart-1)" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="py-4 text-center text-sm text-muted-foreground">Grafik tren muncul setelah ada minimal dua hasil.</p>
        )}
        <ul className="flex max-h-56 flex-col divide-y overflow-y-auto text-sm">
          {[...sorted].reverse().map((r) => {
            const band = classify(kind, Number(r.value_mg_dl), ctx, sex);
            return (
              <li key={r.id} className="flex items-center gap-2 py-1.5">
                <span className="w-36 shrink-0 text-xs text-muted-foreground">{formatDateTime(r.measured_at)}</span>
                <span className="tabular w-16 font-medium">{formatNumber(Number(r.value_mg_dl), 1)}</span>
                <Badge variant={LEVEL_TONE[band.level]}>{band.label}</Badge>
                <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{r.notes}</span>
                <Button variant="ghost" size="icon-sm" onClick={() => onEdit(r)} aria-label="Ubah hasil">
                  <Pencil />
                </Button>
              </li>
            );
          })}
        </ul>
        <a href={ref.source.url} target="_blank" rel="noreferrer" className="flex items-start gap-1 text-[11px] text-muted-foreground hover:text-foreground">
          <ExternalLink className="mt-0.5 size-3 shrink-0" /> Sumber: {ref.source.label}
        </a>
      </CardContent>
    </Card>
  );
}

export function BloodClient({ checks, sex }: { checks: Check[]; sex: Sex | null }) {
  const [tab, setTab] = React.useState<CheckKind>("glucose");
  const [dialog, setDialog] = React.useState<{ open: boolean; check: Check | null; key: number }>({ open: false, check: null, key: 0 });
  const byKind = (k: CheckKind) => checks.filter((c) => c.kind === k);
  const open = (check: Check | null) => setDialog((d) => ({ open: true, check, key: d.key + 1 }));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        className="mb-0 sm:mb-0"
        title="Cek Darah"
        description="Catatan gula darah, kolesterol total, dan asam urat dari alat cek mandiri."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/cek-darah/ringkasan">
                <FileText /> Ringkasan untuk dokter
              </Link>
            </Button>
            <Button onClick={() => open(null)}>
              <Plus /> Hasil
            </Button>
          </>
        }
      />
      <div className="flex items-start gap-2 rounded-xl border border-info/30 bg-info/8 px-4 py-3 text-sm">
        <Info className="mt-0.5 size-4 shrink-0 text-info" />
        <p>
          {DISCLAIMER}
          {!sex && (
            <>
              {" "}
              <Link href="/pengaturan" className="font-medium text-primary hover:underline">
                Isi jenis kelamin
              </Link>{" "}
              agar rentang asam urat sesuai.
            </>
          )}
        </p>
      </div>

      {checks.length === 0 ? (
        <EmptyState
          icon={Droplet}
          title="Belum ada hasil cek darah"
          description="Catat hasil dari alat pribadi lengkap dengan tanggal, jam, dan kondisinya."
          action={
            <Button onClick={() => open(null)}>
              <Plus /> Hasil
            </Button>
          }
        />
      ) : (
        <Tabs value={tab} onValueChange={(v) => setTab(v as CheckKind)}>
          <TabsList>
            {(Object.keys(KIND_LABELS) as CheckKind[]).map((k) => (
              <TabsTrigger key={k} value={k}>
                {KIND_LABELS[k]} <span className="text-xs text-muted-foreground">{byKind(k).length}</span>
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="glucose" className="grid gap-5 xl:grid-cols-2">
            {(Object.keys(CONTEXT_LABELS) as GlucoseContext[])
              .filter((ctx) => byKind("glucose").some((c) => c.glucose_context === ctx))
              .map((ctx) => (
                <TrendCard key={ctx} kind="glucose" ctx={ctx} rows={byKind("glucose").filter((c) => c.glucose_context === ctx)} sex={sex} onEdit={open} />
              ))}
            {byKind("glucose").length === 0 && <EmptyState compact icon={Droplet} title="Belum ada hasil gula darah" />}
          </TabsContent>
          {(["cholesterol", "uric_acid"] as const).map((k) => (
            <TabsContent key={k} value={k}>
              {byKind(k).length ? <TrendCard kind={k} ctx={null} rows={byKind(k)} sex={sex} onEdit={open} /> : <EmptyState compact icon={Droplet} title={`Belum ada hasil ${KIND_LABELS[k].toLowerCase()}`} />}
            </TabsContent>
          ))}
        </Tabs>
      )}
      {dialog.open && <CheckDialog key={dialog.key} check={dialog.check} defaultKind={tab} open={dialog.open} onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))} />}
    </div>
  );
}
