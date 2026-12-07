import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { formatDateTime, formatNumber } from "@/lib/format";
import { addDays, formatDate, startOfJakartaDay, todayJakarta } from "@/lib/date";
import { classify, CONTEXT_LABELS, DISCLAIMER, KIND_LABELS, LEVEL_TONE, reference, summarize, type CheckKind, type GlucoseContext } from "@/lib/health/blood";
import { SummaryToolbar, type CsvRow } from "./summary-toolbar";

export const metadata: Metadata = { title: "Ringkasan Cek Darah" };

const ORDER = ["glucose:fasting", "glucose:post_meal_2h", "glucose:random", "cholesterol", "uric_acid"];

export default async function RingkasanPage({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const { d } = await searchParams;
  const days = [30, 90, 180, 365].includes(Number(d)) ? Number(d) : 90;
  const today = todayJakarta();
  const from = addDays(today, -(days - 1));
  const supabase = await createClient();
  const [checks, profile] = await Promise.all([
    supabase.from("health_checks").select("*").gte("measured_at", startOfJakartaDay(from).toISOString()).order("measured_at", { ascending: true }).limit(5000),
    supabase.from("profiles").select("full_name, sex").maybeSingle(),
  ]);
  if (checks.error) throw new Error(checks.error.message);
  const rows = checks.data ?? [];
  const sex = profile.data?.sex === "female" ? "female" : profile.data?.sex === "male" ? "male" : null;
  const groups = summarize(rows, sex).sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key));
  const title = (kind: CheckKind, ctx: GlucoseContext | null) => (kind === "glucose" && ctx ? `${KIND_LABELS[kind]} (${CONTEXT_LABELS[ctx].toLowerCase()})` : KIND_LABELS[kind]);

  const csv: CsvRow[] = [
    ["Waktu (WIB)", "Parameter", "Kondisi", "Nilai (mg/dL)", "Status", "Catatan"],
    ...rows.map((r) => {
      const ctx = (r.glucose_context ?? null) as GlucoseContext | null;
      return [
        formatDateTime(r.measured_at),
        KIND_LABELS[r.kind as CheckKind],
        ctx ? CONTEXT_LABELS[ctx] : "",
        Number(r.value_mg_dl),
        classify(r.kind as CheckKind, Number(r.value_mg_dl), ctx, sex).label,
        r.notes ?? "",
      ];
    }),
  ];
  const sources = [...new Map(groups.map((g) => [reference(g.kind, g.context, sex).source.url, reference(g.kind, g.context, sex).source])).values()];

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 print:max-w-none print:gap-4 print:text-[11pt]">
      <SummaryToolbar rows={csv} filename={`cek-darah-${from}-sd-${today}.csv`} days={days} />
      <header className="flex flex-col gap-1 border-b pb-4">
        <h1 className="text-2xl font-bold">Ringkasan Hasil Cek Darah Mandiri</h1>
        <p className="text-sm text-muted-foreground">
          {profile.data?.full_name ? `${profile.data.full_name} · ` : ""}
          {sex ? (sex === "female" ? "Perempuan · " : "Laki-laki · ") : ""}
          Periode {formatDate(from)} s.d. {formatDate(today)} · {rows.length} pengukuran · satuan mg/dL
        </p>
      </header>

      {groups.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Belum ada hasil pada periode ini.</p>
      ) : (
        <>
          <section className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Parameter</th>
                  <th className="px-2 py-2 text-right font-medium">n</th>
                  <th className="px-2 py-2 text-right font-medium">Min</th>
                  <th className="px-2 py-2 text-right font-medium">Rata-rata</th>
                  <th className="px-2 py-2 text-right font-medium">Maks</th>
                  <th className="px-2 py-2 font-medium">Terakhir</th>
                  <th className="px-2 py-2 text-right font-medium">Di luar rentang</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => {
                  const band = classify(g.kind, Number(g.latest.value_mg_dl), g.context, sex);
                  return (
                    <tr key={g.key} className="border-b align-top">
                      <td className="py-2 pr-3">
                        <p className="font-medium">{title(g.kind, g.context)}</p>
                        <p className="text-xs text-muted-foreground">{reference(g.kind, g.context, sex).summary}</p>
                      </td>
                      <td className="tabular px-2 py-2 text-right">{g.count}</td>
                      <td className="tabular px-2 py-2 text-right">{formatNumber(g.min, 1)}</td>
                      <td className="tabular px-2 py-2 text-right">{formatNumber(g.avg, 1)}</td>
                      <td className="tabular px-2 py-2 text-right">{formatNumber(g.max, 1)}</td>
                      <td className="px-2 py-2">
                        <span className="tabular font-medium">{formatNumber(Number(g.latest.value_mg_dl), 1)}</span>{" "}
                        <Badge variant={LEVEL_TONE[band.level]}>{band.label}</Badge>
                        <p className="text-xs text-muted-foreground">{formatDateTime(g.latest.measured_at)}</p>
                      </td>
                      <td className="tabular px-2 py-2 text-right">
                        {g.outOfRange} / {g.count}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-base font-semibold">Seluruh pengukuran</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-1.5 pr-3 font-medium">Waktu (WIB)</th>
                    <th className="px-2 py-1.5 font-medium">Parameter</th>
                    <th className="px-2 py-1.5 text-right font-medium">Nilai</th>
                    <th className="px-2 py-1.5 font-medium">Status</th>
                    <th className="px-2 py-1.5 font-medium">Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {[...rows].reverse().map((r) => {
                    const ctx = (r.glucose_context ?? null) as GlucoseContext | null;
                    const band = classify(r.kind as CheckKind, Number(r.value_mg_dl), ctx, sex);
                    return (
                      <tr key={r.id} className="border-b break-inside-avoid">
                        <td className="py-1.5 pr-3 whitespace-nowrap">{formatDateTime(r.measured_at)}</td>
                        <td className="px-2 py-1.5">{title(r.kind as CheckKind, ctx)}</td>
                        <td className="tabular px-2 py-1.5 text-right font-medium">{formatNumber(Number(r.value_mg_dl), 1)}</td>
                        <td className="px-2 py-1.5">
                          <Badge variant={LEVEL_TONE[band.level]}>{band.label}</Badge>
                        </td>
                        <td className="px-2 py-1.5 text-xs text-muted-foreground">{r.notes}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <footer className="flex flex-col gap-1 border-t pt-3 text-xs text-muted-foreground">
        <p>{DISCLAIMER}</p>
        {sources.map((s) => (
          <p key={s.url}>
            Acuan: {s.label}. {s.url}
          </p>
        ))}
        <p>Dicetak {formatDateTime(new Date())}</p>
      </footer>
    </div>
  );
}
