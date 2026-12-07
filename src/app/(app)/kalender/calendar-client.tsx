"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Repeat } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { formatDate, formatTime, toJakartaDateString } from "@/lib/date";
import { jakartaMinutes, monthGrid, shiftDate, weekDays, type CalendarView } from "@/lib/calendar/grid";
import { itemsOnDate, SOURCE_LABELS, type CalendarItem, type CalendarSource } from "@/lib/calendar/items";
import { layoutDay } from "@/lib/calendar/layout";
import { moveCalendarItem } from "./actions";
import { EventDialog, type EventRow } from "./event-dialog";

const HOUR_PX = 48;
const SLOT_MIN = 30;
const SOURCES: CalendarSource[] = ["event", "task", "course", "assignment", "paper", "revision", "project"];

type DialogState = {
  key: number;
  event: EventRow | null;
  defaults?: { date: string; startMin?: number; allDay?: boolean };
};

function useClockMinutes(active: boolean) {
  const [now, setNow] = React.useState<{ date: string; minutes: number } | null>(null);
  React.useEffect(() => {
    if (!active) return;
    const tick = () => {
      const d = new Date();
      setNow({ date: toJakartaDateString(d), minutes: jakartaMinutes(d.toISOString()) });
    };
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 60_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [active]);
  return now;
}

function ItemChip({
  item,
  onOpen,
  compact = false,
}: {
  item: CalendarItem;
  onOpen: (i: CalendarItem) => void;
  compact?: boolean;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: item.key,
    data: { item },
    disabled: !item.draggable,
  });
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(item);
      }}
      className={cn(
        "flex w-full min-w-0 items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left text-[11px] leading-tight transition-colors hover:brightness-95 dark:hover:brightness-125",
        item.allDay || compact ? "font-medium" : "",
        item.draggable && "cursor-grab active:cursor-grabbing",
        isDragging && "opacity-40",
        item.done && "line-through opacity-60",
      )}
      style={{ backgroundColor: `${item.color}22`, color: item.color }}
      title={`${SOURCE_LABELS[item.source]}: ${item.title}`}
    >
      {!item.allDay && (
        <span className="tabular shrink-0 opacity-80">
          {formatTime(item.source === "event" || item.source === "course" ? item.start : item.end)}
        </span>
      )}
      <span className="truncate text-foreground/90">{item.title}</span>
      {item.recurring && item.source === "event" && <Repeat className="size-3 shrink-0 opacity-70" />}
    </button>
  );
}

function MonthCell({
  date,
  inMonth,
  isToday,
  items,
  onOpen,
  onCreate,
  onShowDay,
}: {
  date: string;
  inMonth: boolean;
  isToday: boolean;
  items: CalendarItem[];
  onOpen: (i: CalendarItem) => void;
  onCreate: (date: string) => void;
  onShowDay: (date: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `day:${date}`, data: { date } });
  const shown = items.slice(0, 3);
  return (
    <div
      ref={setNodeRef}
      onClick={() => onCreate(date)}
      className={cn(
        "group flex min-h-24 cursor-pointer flex-col gap-1 border-r border-b p-1.5 transition-colors last:border-r-0 sm:min-h-28",
        !inMonth && "bg-muted/30",
        isOver && "bg-accent/70",
      )}
    >
      <div className="flex items-center justify-between">
        <span
          className={cn(
            "tabular grid size-6 place-items-center rounded-full text-xs",
            isToday
              ? "bg-primary font-semibold text-primary-foreground"
              : inMonth
                ? "text-foreground"
                : "text-muted-foreground",
          )}
        >
          {Number(date.slice(8))}
        </span>
        <Plus className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
      </div>
      <div className="flex min-w-0 flex-col gap-0.5">
        {shown.map((i) => (
          <ItemChip key={i.key} item={i} onOpen={onOpen} compact />
        ))}
        {items.length > 3 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onShowDay(date);
            }}
            className="px-1.5 text-left text-[11px] font-medium text-muted-foreground hover:text-foreground"
          >
            +{items.length - 3} lainnya
          </button>
        )}
      </div>
    </div>
  );
}

function Slot({
  date,
  minute,
  onCreate,
}: {
  date: string;
  minute: number;
  onCreate: (date: string, minute: number) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `slot:${date}:${minute}`, data: { date, minute } });
  return (
    <div
      ref={setNodeRef}
      onClick={() => onCreate(date, minute)}
      className={cn(
        "cursor-pointer border-b border-border/40 transition-colors hover:bg-accent/30",
        minute % 60 === 30 && "border-dashed",
        isOver && "bg-accent/70",
      )}
      style={{ height: (HOUR_PX * SLOT_MIN) / 60 }}
    />
  );
}

function AllDayCell({
  date,
  items,
  onOpen,
}: {
  date: string;
  items: CalendarItem[];
  onOpen: (i: CalendarItem) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `day:${date}`, data: { date } });
  return (
    <div
      ref={setNodeRef}
      className={cn("flex min-h-8 min-w-0 flex-col gap-0.5 border-r p-1 last:border-r-0", isOver && "bg-accent/70")}
    >
      {items.map((i) => (
        <ItemChip key={i.key} item={i} onOpen={onOpen} compact />
      ))}
    </div>
  );
}

function TimeGrid({
  days,
  items,
  today,
  onOpen,
  onCreate,
}: {
  days: string[];
  items: CalendarItem[];
  today: string;
  onOpen: (i: CalendarItem) => void;
  onCreate: (date: string, minute: number) => void;
}) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const now = useClockMinutes(days.includes(today));

  React.useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 7 * HOUR_PX;
  }, []);

  const cols = `56px repeat(${days.length}, minmax(0, 1fr))`;

  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-card">
      {/* Header hari */}
      <div className="grid border-b" style={{ gridTemplateColumns: cols }}>
        <div className="border-r" />
        {days.map((d) => (
          <div key={d} className="flex flex-col items-center gap-0.5 border-r py-2 last:border-r-0">
            <span className="text-[11px] font-medium text-muted-foreground uppercase">
              {formatDate(d, { weekday: "short" })}
            </span>
            <span
              className={cn(
                "tabular grid size-7 place-items-center rounded-full text-sm font-semibold",
                d === today && "bg-primary text-primary-foreground",
              )}
            >
              {Number(d.slice(8))}
            </span>
          </div>
        ))}
      </div>
      {/* Baris sepanjang hari */}
      <div className="grid border-b bg-muted/20" style={{ gridTemplateColumns: cols }}>
        <div className="flex items-center justify-end border-r pr-2 text-[10px] text-muted-foreground">Sehari</div>
        {days.map((d) => (
          <AllDayCell key={d} date={d} items={itemsOnDate(items, d).filter((i) => i.allDay)} onOpen={onOpen} />
        ))}
      </div>
      {/* Grid jam */}
      <div ref={scrollRef} className="scrollbar-thin max-h-[62dvh] overflow-y-auto">
        <div className="relative grid" style={{ gridTemplateColumns: cols }}>
          <div className="border-r">
            {Array.from({ length: 24 }, (_, h) => (
              <div
                key={h}
                className="relative pr-2 text-right text-[10px] text-muted-foreground"
                style={{ height: HOUR_PX }}
              >
                {h > 0 && <span className="tabular absolute -top-2 right-2">{String(h).padStart(2, "0")}:00</span>}
              </div>
            ))}
          </div>
          {days.map((d) => {
            const timed = itemsOnDate(items, d).filter((i) => !i.allDay);
            const blocks = timed.map((i) => {
              const sameDay = toJakartaDateString(new Date(i.start)) === d;
              const startMin = sameDay ? jakartaMinutes(i.start) : 0;
              const endsSameDay = toJakartaDateString(new Date(i.end)) === d;
              const endMin = endsSameDay ? jakartaMinutes(i.end) : 24 * 60;
              return { id: i.key, startMin, endMin: Math.max(endMin, startMin + 15) };
            });
            const placed = new Map(layoutDay(blocks).map((b) => [b.id, b]));
            return (
              <div key={d} className={cn("relative border-r last:border-r-0", d === today && "bg-primary/[0.03]")}>
                {Array.from({ length: (24 * 60) / SLOT_MIN }, (_, s) => (
                  <Slot key={s} date={d} minute={s * SLOT_MIN} onCreate={onCreate} />
                ))}
                {timed.map((i) => {
                  const b = placed.get(i.key);
                  if (!b) return null;
                  const top = (b.startMin / 60) * HOUR_PX;
                  const height = Math.max(20, ((b.endMin - b.startMin) / 60) * HOUR_PX - 2);
                  return (
                    <TimedBlock
                      key={i.key}
                      item={i}
                      style={{
                        top,
                        height,
                        left: `calc(${(b.column / b.columns) * 100}% + 2px)`,
                        width: `calc(${100 / b.columns}% - 4px)`,
                      }}
                      onOpen={onOpen}
                    />
                  );
                })}
                {now && now.date === d && (
                  <div
                    className="pointer-events-none absolute right-0 left-0 z-20 flex items-center"
                    style={{ top: (now.minutes / 60) * HOUR_PX }}
                  >
                    <span className="-ml-1 size-2 rounded-full bg-destructive" />
                    <span className="h-0.5 flex-1 bg-destructive" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TimedBlock({
  item,
  style,
  onOpen,
}: {
  item: CalendarItem;
  style: React.CSSProperties;
  onOpen: (i: CalendarItem) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: item.key,
    data: { item },
    disabled: !item.draggable,
  });
  const showTimeRange = item.source === "event" || item.source === "course";
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(item);
      }}
      className={cn(
        "absolute z-10 flex flex-col overflow-hidden rounded-md border-l-[3px] px-1.5 py-1 text-left text-[11px] leading-tight shadow-sm transition-shadow hover:shadow-md",
        item.draggable && "cursor-grab active:cursor-grabbing",
        isDragging && "opacity-40",
        item.done && "opacity-60",
      )}
      style={{
        ...style,
        backgroundColor: `color-mix(in oklch, ${item.color} 16%, var(--card))`,
        borderLeftColor: item.color,
      }}
    >
      <span className={cn("truncate font-semibold", item.done && "line-through")}>{item.title}</span>
      <span className="tabular truncate text-muted-foreground">
        {showTimeRange ? `${formatTime(item.start)} - ${formatTime(item.end)}` : `Tenggat ${formatTime(item.end)}`}
      </span>
      {item.subtitle && <span className="truncate text-muted-foreground">{item.subtitle}</span>}
    </button>
  );
}

export function CalendarClient({
  view,
  date,
  today,
  weekStartsOn,
  items,
  events,
}: {
  view: CalendarView;
  date: string;
  today: string;
  weekStartsOn: number;
  items: CalendarItem[];
  events: EventRow[];
}) {
  const router = useRouter();
  const [, startTransition] = React.useTransition();
  const [hidden, setHidden] = React.useState<Set<CalendarSource>>(new Set());
  const [dialog, setDialog] = React.useState<DialogState | null>(null);
  const [optimistic, applyOptimistic] = React.useOptimistic(
    items,
    (state: CalendarItem[], move: { key: string; deltaMs: number }) =>
      state.map((i) =>
        i.key === move.key || (move.key.startsWith("event:") && i.id === move.key.split(":")[1])
          ? {
              ...i,
              start: new Date(Date.parse(i.start) + move.deltaMs).toISOString(),
              end: new Date(Date.parse(i.end) + move.deltaMs).toISOString(),
              date: toJakartaDateString(new Date(Date.parse(i.start) + move.deltaMs)),
            }
          : i,
      ),
  );
  const [activeItem, setActiveItem] = React.useState<CalendarItem | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
  );

  const visible = optimistic.filter((i) => !hidden.has(i.source));
  const go = (v: CalendarView, d: string) => router.push(`/kalender?view=${v}&date=${d}`);

  const openItem = (i: CalendarItem) => {
    if (i.source === "event") {
      const ev = events.find((e) => e.id === i.id);
      if (ev) setDialog({ key: Date.now(), event: ev });
      return;
    }
    if (i.href) router.push(i.href);
  };

  const createAt = (d: string, minute?: number) =>
    setDialog({ key: Date.now(), event: null, defaults: { date: d, startMin: minute, allDay: false } });

  const onDragEnd = (e: DragEndEvent) => {
    setActiveItem(null);
    const item = e.active.data.current?.item as CalendarItem | undefined;
    const target = e.over?.data.current as { date: string; minute?: number } | undefined;
    if (!item || !target) return;
    let deltaMs: number;
    if (target.minute !== undefined) {
      const newStart = new Date(`${target.date}T00:00:00+07:00`).getTime() + target.minute * 60_000;
      const anchor = item.source === "event" ? Date.parse(item.start) : Date.parse(item.end);
      deltaMs = newStart - anchor;
    } else {
      const days = Math.round(
        (Date.parse(`${target.date}T00:00:00Z`) - Date.parse(`${item.date}T00:00:00Z`)) / 86_400_000,
      );
      deltaMs = days * 86_400_000;
    }
    if (!deltaMs) return;
    if (item.recurring && item.source === "event") toast.info("Seluruh seri acara berulang ikut digeser.");
    startTransition(async () => {
      applyOptimistic({ key: item.key, deltaMs });
      const res = await moveCalendarItem({
        source: item.source as "event" | "task" | "assignment",
        id: item.id,
        deltaMs,
      });
      if (!res.ok) toast.error(res.error);
      router.refresh();
    });
  };

  const title =
    view === "month"
      ? formatDate(date, { month: "long", year: "numeric" })
      : view === "week"
        ? (() => {
            const days = weekDays(date, weekStartsOn);
            return `${formatDate(days[0], { day: "numeric", month: "short" })} - ${formatDate(days[6], { day: "numeric", month: "short", year: "numeric" })}`;
          })()
        : formatDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const grid = monthGrid(date, weekStartsOn);
  const month = date.slice(0, 7);

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Kalender"
        description="Acara pribadi digabung dengan tenggat tugas, kuliah, riset, dan proyek. Seret untuk menjadwal ulang."
        actions={
          <Button onClick={() => createAt(date === today || view !== "month" ? date : `${month}-01`, 9 * 60)}>
            <Plus /> Acara baru
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => go(view, shiftDate(view, date, -1))}
            aria-label="Sebelumnya"
          >
            <ChevronLeft />
          </Button>
          <Button variant="outline" onClick={() => go(view, today)}>
            Hari ini
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => go(view, shiftDate(view, date, 1))}
            aria-label="Berikutnya"
          >
            <ChevronRight />
          </Button>
          <h2 className="ml-2 text-lg font-semibold capitalize">{title}</h2>
        </div>
        <Tabs value={view} onValueChange={(v) => go(v as CalendarView, date)}>
          <TabsList>
            <TabsTrigger value="month">Bulan</TabsTrigger>
            <TabsTrigger value="week">Minggu</TabsTrigger>
            <TabsTrigger value="day">Hari</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5">
        {SOURCES.map((s) => {
          const off = hidden.has(s);
          const count = optimistic.filter((i) => i.source === s).length;
          return (
            <button
              key={s}
              type="button"
              onClick={() =>
                setHidden((h) => {
                  const next = new Set(h);
                  if (next.has(s)) next.delete(s);
                  else next.add(s);
                  return next;
                })
              }
              aria-pressed={!off}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                off ? "text-muted-foreground line-through opacity-60" : "bg-card hover:bg-accent",
              )}
            >
              {SOURCE_LABELS[s]}
              <span className="tabular text-muted-foreground">{count}</span>
            </button>
          );
        })}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={(e) => setActiveItem((e.active.data.current?.item as CalendarItem) ?? null)}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveItem(null)}
      >
        {view === "month" ? (
          <div className="animate-fade-in overflow-hidden rounded-2xl border bg-card shadow-card">
            <div className="grid grid-cols-7 border-b bg-muted/30">
              {grid.slice(0, 7).map((d) => (
                <div
                  key={d}
                  className="border-r py-2 text-center text-[11px] font-semibold tracking-wide text-muted-foreground uppercase last:border-r-0"
                >
                  {formatDate(d, { weekday: "short" })}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {grid.map((d) => (
                <MonthCell
                  key={d}
                  date={d}
                  inMonth={d.slice(0, 7) === month}
                  isToday={d === today}
                  items={itemsOnDate(visible, d)}
                  onOpen={openItem}
                  onCreate={(day) => createAt(day, 9 * 60)}
                  onShowDay={(day) => go("day", day)}
                />
              ))}
            </div>
          </div>
        ) : (
          <TimeGrid
            days={view === "week" ? weekDays(date, weekStartsOn) : [date]}
            items={visible}
            today={today}
            onOpen={openItem}
            onCreate={createAt}
          />
        )}
        <DragOverlay>
          {activeItem ? (
            <div
              className="w-44 truncate rounded-md px-2 py-1 text-xs font-medium shadow-lg"
              style={{
                backgroundColor: `color-mix(in oklch, ${activeItem.color} 22%, var(--card))`,
                color: "var(--foreground)",
              }}
            >
              {activeItem.title}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {items.length === 0 && (
        <p className="mt-4 flex items-center justify-center gap-2 text-center text-sm text-muted-foreground">
          <CalendarDays className="size-4" /> Belum ada agenda di rentang ini. Klik tanggal atau jam untuk menambah
          acara, atau tambahkan tenggat di{" "}
          <Link href="/proyek" className="font-medium text-primary hover:underline">
            Proyek & Tugas
          </Link>
          .
        </p>
      )}

      {dialog && (
        <EventDialog
          key={dialog.key}
          open
          onOpenChange={(open) => !open && setDialog(null)}
          event={dialog.event}
          defaults={dialog.defaults}
        />
      )}
    </div>
  );
}
