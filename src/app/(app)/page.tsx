import Link from "next/link";
import {
  AlarmClock,
  CalendarDays,
  CandlestickChart,
  CheckCircle2,
  Droplets,
  Flame,
  FlaskConical,
  HeartPulse,
  ListTodo,
  Repeat,
  Scale,
  TriangleAlert,
} from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { SectionCard } from "@/components/dashboard/section-card";
import { StatTile } from "@/components/dashboard/stat-tile";
import { ProgressRing } from "@/components/dashboard/ring";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { formatDate, formatLongToday, formatTime, greeting, relativeDue } from "@/lib/date";
import { formatNumber } from "@/lib/format";
import { PAPER_STATUS_LABELS, getTodaySummary } from "@/lib/dashboard/summary";
import { cn } from "@/lib/utils";

const PRIORITY_VARIANT: Record<string, "destructive" | "warning" | "info" | "secondary"> = {
  urgent: "destructive",
  high: "warning",
  medium: "info",
  low: "secondary",
};

const PRIORITY_LABEL: Record<string, string> = { urgent: "Mendesak", high: "Tinggi", medium: "Sedang", low: "Rendah" };

const PAPER_PIPELINE = [
  "idea",
  "literature_review",
  "data_processing",
  "writing",
  "internal_review",
  "submitted",
  "under_review",
  "revision",
  "accepted",
  "published",
];

export default async function HomePage() {
  const s = await getTodaySummary();
  const firstName = s.name?.split(" ")[0];

  const habitsDone = s.habits.filter((h) => h.done >= h.target).length;
  const habitRatio = s.habits.length ? habitsDone / s.habits.length : 0;
  const netKcal = s.health.kcalIn - s.health.kcalOut;
  const kcalRatio = s.health.kcalTarget ? netKcal / s.health.kcalTarget : 0;
  const activePapers = s.papers.total - (s.papers.counts.published ?? 0) - (s.papers.counts.rejected ?? 0);

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      {/* Salam dan tanggal */}
      <section className="flex animate-fade-in flex-col gap-1">
        <p className="text-sm font-medium text-muted-foreground">{formatLongToday()}</p>
        <h1 className="text-2xl font-bold sm:text-3xl">
          {greeting()}
          {firstName ? `, ${firstName}` : ""}
        </h1>
      </section>

      {/* Ringkasan angka */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatTile
          label="Tenggat 14 hari"
          value={formatNumber(s.deadlines.length)}
          hint={s.overdueCount > 0 ? `${s.overdueCount} tugas terlambat` : "Tidak ada yang terlambat"}
          icon={AlarmClock}
          tone={s.overdueCount > 0 ? "destructive" : "default"}
        />
        <StatTile
          label="Habit hari ini"
          value={s.habits.length ? `${habitsDone}/${s.habits.length}` : "-"}
          hint={s.habits.length ? `${Math.round(habitRatio * 100)}% selesai` : "Belum ada habit"}
          icon={Repeat}
          tone={s.habits.length && habitRatio === 1 ? "success" : "default"}
        />
        <StatTile
          label="Kalori hari ini"
          value={formatNumber(netKcal)}
          hint={s.health.kcalTarget ? `dari target ${formatNumber(s.health.kcalTarget)} kkal` : "Target belum diatur"}
          icon={Flame}
          tone={kcalRatio > 1.05 ? "warning" : "default"}
        />
        <StatTile
          label="Berat terakhir"
          value={s.health.latestWeight ? `${formatNumber(s.health.latestWeight.kg, 1)} kg` : "-"}
          hint={
            s.health.latestWeight
              ? `${formatDate(s.health.latestWeight.date, { day: "numeric", month: "short" })}${
                  s.health.weightDelta !== null
                    ? ` · ${s.health.weightDelta > 0 ? "+" : ""}${formatNumber(s.health.weightDelta, 1)} kg`
                    : ""
                }`
              : "Belum ada catatan"
          }
          icon={Scale}
          tone="info"
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-3 lg:gap-6">
        {/* Tenggat terdekat */}
        <SectionCard
          title="Tugas & tenggat terdekat"
          description="Dari proyek, kuliah, dan riset"
          icon={ListTodo}
          href="/proyek"
          className="lg:col-span-2"
        >
          {s.deadlines.length === 0 ? (
            <EmptyState
              compact
              icon={CheckCircle2}
              title="Belum ada tenggat"
              description="Buat proyek dan tugas pertamamu, tenggatnya akan muncul di sini."
              action={
                <Button asChild size="sm">
                  <Link href="/proyek">Buat tugas</Link>
                </Button>
              }
            />
          ) : (
            <ul className="-mx-2 flex flex-col">
              {s.deadlines.map((d) => {
                const rel = relativeDue(d.dueDate, s.today);
                const overdue = rel.startsWith("Terlambat");
                return (
                  <li key={`${d.source}-${d.id}`}>
                    <Link
                      href={d.href}
                      className="flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-accent/60"
                    >
                      <span
                        className={cn(
                          "size-2 shrink-0 rounded-full",
                          overdue ? "bg-destructive" : rel === "Hari ini" ? "bg-warning" : "bg-primary/50",
                        )}
                      />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{d.title}</span>
                      <Badge variant="outline" className="hidden sm:inline-flex">
                        {d.source}
                      </Badge>
                      {d.priority && (
                        <Badge variant={PRIORITY_VARIANT[d.priority] ?? "secondary"} className="hidden md:inline-flex">
                          {PRIORITY_LABEL[d.priority] ?? d.priority}
                        </Badge>
                      )}
                      <span
                        className={cn(
                          "tabular w-28 shrink-0 text-right text-xs",
                          overdue ? "font-medium text-destructive" : "text-muted-foreground",
                        )}
                      >
                        {rel}
                        {d.dueAt && !overdue ? ` · ${formatTime(d.dueAt)}` : ""}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        {/* Agenda */}
        <SectionCard title="Agenda hari ini" description="Acara dan jadwal kuliah" icon={CalendarDays} href="/kalender">
          {s.agenda.length === 0 ? (
            <EmptyState
              compact
              icon={CalendarDays}
              title="Hari ini kosong"
              description="Tambahkan acara atau jadwal kuliah agar agenda tampil di sini."
            />
          ) : (
            <ol className="relative flex flex-col gap-3 border-l border-border pl-4">
              {s.agenda.map((a) => (
                <li key={`${a.kind}-${a.id}`} className="relative">
                  <span
                    className="absolute top-1.5 -left-[21px] size-2.5 rounded-full ring-4 ring-card"
                    style={{ backgroundColor: a.color }}
                  />
                  <p className="tabular text-xs text-muted-foreground">
                    {a.allDay
                      ? "Sepanjang hari"
                      : `${formatTime(a.startAt)}${a.endAt ? ` - ${formatTime(a.endAt)}` : ""}`}
                  </p>
                  <p className="text-sm font-medium">{a.title}</p>
                  {a.location && <p className="text-xs text-muted-foreground">{a.location}</p>}
                </li>
              ))}
            </ol>
          )}
        </SectionCard>
      </section>

      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
        {/* Habit */}
        <SectionCard
          title="Progres habit"
          description="Kebiasaan yang dijadwalkan hari ini"
          icon={Repeat}
          href="/habit"
        >
          {s.habits.length === 0 ? (
            <EmptyState
              compact
              icon={Repeat}
              title="Belum ada habit"
              description="Mulai dari satu kebiasaan kecil, misalnya membaca 20 menit."
            />
          ) : (
            <div className="flex items-center gap-5">
              <ProgressRing value={habitRatio} color="var(--success)">
                <span className="tabular text-xl font-bold">{Math.round(habitRatio * 100)}%</span>
              </ProgressRing>
              <ul className="flex min-w-0 flex-1 flex-col gap-2">
                {s.habits.slice(0, 5).map((h) => (
                  <li key={h.id} className="flex items-center gap-2 text-sm">
                    <CheckCircle2
                      className={cn(
                        "size-4 shrink-0",
                        h.done >= h.target ? "text-success" : "text-muted-foreground/40",
                      )}
                    />
                    <span className={cn("truncate", h.done >= h.target && "text-muted-foreground line-through")}>
                      {h.name}
                    </span>
                    {h.target > 1 && (
                      <span className="tabular ml-auto text-xs text-muted-foreground">
                        {h.done}/{h.target}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </SectionCard>

        {/* Kalori dan air */}
        <SectionCard
          title="Kesehatan hari ini"
          description="Kalori, makro, dan air"
          icon={HeartPulse}
          href="/kesehatan"
        >
          {!s.health.profileComplete && !s.health.kcalIn ? (
            <EmptyState
              compact
              icon={HeartPulse}
              title="Lengkapi profil kesehatan"
              description="Isi jenis kelamin, tanggal lahir, dan tinggi di pengaturan agar target kalori dihitung otomatis."
              action={
                <Button asChild size="sm" variant="outline">
                  <Link href="/pengaturan">Buka pengaturan</Link>
                </Button>
              }
            />
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-5">
                <ProgressRing value={kcalRatio} color={kcalRatio > 1.05 ? "var(--warning)" : "var(--primary)"}>
                  <div className="flex flex-col">
                    <span className="tabular text-lg leading-tight font-bold">{formatNumber(netKcal)}</span>
                    <span className="text-[10px] text-muted-foreground">kkal netto</span>
                  </div>
                </ProgressRing>
                <dl className="grid flex-1 grid-cols-3 gap-2 text-center">
                  {(
                    [
                      ["Protein", s.health.macros.protein],
                      ["Karbo", s.health.macros.carbs],
                      ["Lemak", s.health.macros.fat],
                    ] as const
                  ).map(([label, v]) => (
                    <div key={label} className="rounded-lg bg-muted/60 px-1 py-2">
                      <dt className="text-[11px] text-muted-foreground">{label}</dt>
                      <dd className="tabular text-sm font-semibold">{formatNumber(v)} g</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Droplets className="size-3.5 text-info" /> Air
                  </span>
                  <span className="tabular font-medium">
                    {formatNumber(s.health.waterMl)} / {formatNumber(s.health.waterTarget)} ml
                  </span>
                </div>
                <Progress value={(s.health.waterMl / s.health.waterTarget) * 100} indicatorClassName="bg-info" />
              </div>
            </div>
          )}
        </SectionCard>

        {/* Paper */}
        <SectionCard title="Status paper" description="Pipeline riset" icon={FlaskConical} href="/riset">
          {s.papers.total === 0 ? (
            <EmptyState
              compact
              icon={FlaskConical}
              title="Belum ada paper"
              description="Catat ide paper pertamamu dan pantau sampai terbit."
            />
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex items-baseline gap-2">
                <span className="tabular text-3xl font-bold">{activePapers}</span>
                <span className="text-sm text-muted-foreground">paper aktif dari {s.papers.total}</span>
              </div>
              <ul className="flex flex-col gap-1.5">
                {PAPER_PIPELINE.filter((st) => s.papers.counts[st]).map((st) => (
                  <li key={st} className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{PAPER_STATUS_LABELS[st]}</span>
                    <Badge
                      variant={
                        st === "published" || st === "accepted" ? "success" : st === "revision" ? "warning" : "soft"
                      }
                    >
                      {s.papers.counts[st]}
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </SectionCard>
      </section>

      {/* Watchlist */}
      <SectionCard
        title="Watchlist trading"
        description="Ringkasan aset yang dipantau"
        icon={CandlestickChart}
        href="/trading"
      >
        {s.watchlist.length === 0 ? (
          <EmptyState
            compact
            icon={CandlestickChart}
            title="Watchlist masih kosong"
            description="Tambahkan aset crypto atau saham untuk melihat harga dan sinyal di sini."
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {s.watchlist.map((w) => (
              <div key={w.id} className="rounded-xl border bg-muted/30 p-3">
                <p className="text-sm font-semibold">{w.symbol}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {w.name ?? (w.asset_type === "crypto" ? "Crypto" : "Saham")}
                </p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <p className="flex items-center justify-center gap-1.5 pb-2 text-center text-xs text-muted-foreground">
        <TriangleAlert className="size-3.5" /> Sinyal trading di aplikasi ini bukan saran keuangan.
      </p>
    </div>
  );
}
