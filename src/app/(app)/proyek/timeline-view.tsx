"use client";

import * as React from "react";
import { GanttChartSquare } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { cn } from "@/lib/utils";
import { dayOfWeek, formatDate, toJakartaDateString } from "@/lib/date";
import { buildTimeline } from "@/lib/tasks/timeline";
import type { Project, Task } from "./types";

const DAY_W = 34;
const ROW_H = 40;

type Row =
  | {
      kind: "project";
      id: string;
      label: string;
      color: string;
      start: string | null;
      end: string | null;
      project: Project;
    }
  | {
      kind: "task";
      id: string;
      label: string;
      color: string;
      start: string | null;
      end: string | null;
      task: Task;
      done: boolean;
      sub: boolean;
    };

export function TimelineView({
  tasks,
  projects,
  today,
  onEditTask,
  onEditProject,
}: {
  tasks: Task[];
  projects: Project[];
  today: string;
  onEditTask: (task: Task) => void;
  onEditProject: (project: Project) => void;
}) {
  const scrollRef = React.useRef<HTMLDivElement>(null);

  const rows = React.useMemo(() => {
    const dated = tasks.filter((t) => t.start_date || t.due_at);
    const taskRow = (t: Task): Row => ({
      kind: "task",
      id: t.id,
      label: t.title,
      color: projects.find((p) => p.id === t.project_id)?.color ?? "#64748b",
      start: t.start_date,
      end: t.due_at ? toJakartaDateString(new Date(t.due_at)) : null,
      task: t,
      done: t.status === "done",
      sub: Boolean(t.parent_id),
    });
    const out: Row[] = [];
    for (const p of projects) {
      const pts = dated.filter((t) => t.project_id === p.id);
      if (!pts.length && !p.start_date && !p.due_date) continue;
      out.push({
        kind: "project",
        id: p.id,
        label: p.name,
        color: p.color,
        start: p.start_date,
        end: p.due_date,
        project: p,
      });
      out.push(...pts.map(taskRow));
    }
    const loose = dated.filter((t) => !t.project_id || !projects.some((p) => p.id === t.project_id));
    out.push(...loose.map(taskRow));
    return out;
  }, [tasks, projects]);

  const timeline = React.useMemo(
    () =>
      buildTimeline(
        rows.map((r) => ({ id: `${r.kind}:${r.id}`, start: r.start, end: r.end })),
        today,
      ),
    [rows, today],
  );
  const barMap = new Map(timeline.bars.map((b) => [b.id, b]));

  React.useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = Math.max(0, (timeline.todayIndex - 3) * DAY_W);
  }, [timeline.todayIndex]);

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={GanttChartSquare}
        title="Timeline masih kosong"
        description="Isi tanggal mulai dan tenggat pada proyek atau tugas agar batangnya tampil di sini."
      />
    );
  }

  const width = timeline.days.length * DAY_W;

  return (
    <div className="animate-fade-in overflow-hidden rounded-2xl border bg-card shadow-card">
      <div className="flex">
        {/* Kolom nama */}
        <div className="w-40 shrink-0 border-r sm:w-56">
          <div className="flex h-14 flex-col justify-end border-b px-3 pb-2">
            <span className="text-[11px] font-semibold text-foreground">
              {formatDate(timeline.rangeStart, { month: "short", year: "numeric" })}
              {timeline.rangeStart.slice(0, 7) !== timeline.rangeEnd.slice(0, 7) &&
                ` - ${formatDate(timeline.rangeEnd, { month: "short", year: "numeric" })}`}
            </span>
            <span className="text-xs text-muted-foreground">Nama</span>
          </div>
          {rows.map((r) => (
            <button
              key={`${r.kind}-${r.id}`}
              type="button"
              onClick={() => (r.kind === "project" ? onEditProject(r.project) : onEditTask(r.task))}
              className={cn(
                "flex w-full items-center gap-2 border-b px-3 text-left text-sm transition-colors hover:bg-accent/50",
                r.kind === "project" && "bg-muted/40 font-semibold",
                r.kind === "task" && r.sub && "pl-6",
              )}
              style={{ height: ROW_H }}
            >
              {r.kind === "project" && (
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: r.color }} />
              )}
              <span className={cn("truncate", r.kind === "task" && r.done && "text-muted-foreground line-through")}>
                {r.label}
              </span>
            </button>
          ))}
        </div>

        {/* Grid hari */}
        <div ref={scrollRef} className="min-w-0 flex-1 overflow-x-auto">
          <div style={{ width }} className="relative">
            <div className="flex h-14 border-b">
              {timeline.days.map((d, i) => {
                const dow = dayOfWeek(d);
                const firstOfMonth = d.endsWith("-01") && i > 0;
                return (
                  <div
                    key={d}
                    className={cn(
                      "relative flex shrink-0 flex-col items-center justify-end pb-2 text-[11px]",
                      (dow === 0 || dow === 6) && "bg-muted/40",
                      d === today && "font-bold text-primary",
                    )}
                    style={{ width: DAY_W }}
                  >
                    {firstOfMonth && (
                      <span className="absolute top-1.5 left-1 text-[11px] font-semibold whitespace-nowrap text-foreground">
                        {formatDate(d, { month: "long", year: "numeric" })}
                      </span>
                    )}
                    <span className="text-muted-foreground">{formatDate(d, { weekday: "narrow" })}</span>
                    <span className="tabular">{Number(d.slice(8))}</span>
                  </div>
                );
              })}
            </div>

            <div className="relative">
              {/* Latar akhir pekan */}
              <div className="pointer-events-none absolute inset-0 flex">
                {timeline.days.map((d) => (
                  <div
                    key={d}
                    className={cn(
                      "h-full shrink-0 border-r border-border/40",
                      (dayOfWeek(d) === 0 || dayOfWeek(d) === 6) && "bg-muted/40",
                    )}
                    style={{ width: DAY_W }}
                  />
                ))}
              </div>
              {/* Garis hari ini */}
              {timeline.todayIndex >= 0 && timeline.todayIndex < timeline.days.length && (
                <div
                  className="pointer-events-none absolute top-0 bottom-0 z-10 w-0.5 bg-primary/70"
                  style={{ left: timeline.todayIndex * DAY_W + DAY_W / 2 }}
                />
              )}
              {rows.map((r) => {
                const bar = barMap.get(`${r.kind}:${r.id}`);
                return (
                  <div key={`${r.kind}-${r.id}`} className="relative border-b" style={{ height: ROW_H }}>
                    {bar && (
                      <button
                        type="button"
                        onClick={() => (r.kind === "project" ? onEditProject(r.project) : onEditTask(r.task))}
                        title={`${r.label}: ${formatDate(r.start ?? r.end)} - ${formatDate(r.end ?? r.start)}`}
                        className={cn(
                          "absolute top-1/2 flex -translate-y-1/2 items-center overflow-hidden px-2 text-[11px] font-medium whitespace-nowrap text-white shadow-sm transition-[filter] hover:brightness-110",
                          r.kind === "project" ? "h-3 rounded-full opacity-80" : "h-6 rounded-md",
                          bar.milestone && r.kind === "task" && "justify-center px-0",
                          r.kind === "task" && r.done && "opacity-45",
                          bar.startsBefore && "rounded-l-none",
                          bar.endsAfter && "rounded-r-none",
                        )}
                        style={{
                          left: bar.offset * DAY_W + (bar.milestone && r.kind === "task" ? DAY_W / 2 - 10 : 3),
                          width: bar.milestone && r.kind === "task" ? 20 : bar.span * DAY_W - 6,
                          backgroundColor: r.color,
                        }}
                      >
                        {bar.milestone && r.kind === "task" ? (
                          <span className="size-2 rotate-45 bg-white" />
                        ) : (
                          r.kind === "task" && bar.span > 2 && <span className="truncate">{r.label}</span>
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <p className="border-t px-4 py-2 text-xs text-muted-foreground">
        Batang menunjukkan rentang tanggal mulai sampai tenggat. Tanda belah ketupat berarti tugas hanya memiliki satu
        tanggal.
      </p>
    </div>
  );
}
