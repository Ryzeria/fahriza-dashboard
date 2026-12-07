"use client";

import * as React from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CalendarClock, FileText, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { relativeDue } from "@/lib/date";
import { PAPER_STATUSES, PAPER_STATUS_LABELS, type PaperStatus } from "@/lib/research/constants";
import { shortAuthors } from "@/lib/research/papers";
import { QuartileBadge, ScopusBadge, STATUS_ACCENT, type Paper } from "./shared";

function PaperCard({
  paper,
  today,
  onOpen,
  overlay,
}: {
  paper: Paper;
  today: string;
  onOpen: (p: Paper) => void;
  overlay?: boolean;
}) {
  const authors = shortAuthors(paper.authors);
  const done = ["accepted", "rejected", "published"].includes(paper.status);
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-xl border bg-card p-3 text-left shadow-card transition-shadow",
        overlay ? "rotate-2 shadow-xl" : "hover:shadow-card-hover",
      )}
    >
      <button
        type="button"
        onClick={() => onOpen(paper)}
        onPointerDown={(e) => e.stopPropagation()}
        className="text-left text-sm leading-snug font-medium hover:underline"
      >
        {paper.title}
      </button>
      {authors && <p className="truncate text-xs text-muted-foreground">{authors}</p>}
      {paper.journal_name && (
        <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          <FileText className="size-3 shrink-0" />
          <span className="truncate">{paper.journal_name}</span>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <ScopusBadge indexed={paper.scopus_indexed} />
        <QuartileBadge quartile={paper.quartile} />
        {paper.target_date && !done && (
          <span
            className={cn(
              "ml-auto flex items-center gap-1 text-[11px] text-muted-foreground",
              paper.target_date < today && "text-destructive",
            )}
          >
            <CalendarClock className="size-3" />
            {relativeDue(paper.target_date, today)}
          </span>
        )}
      </div>
    </div>
  );
}

function DraggablePaper(props: { paper: Paper; today: string; onOpen: (p: Paper) => void }) {
  const { attributes, listeners, setNodeRef: setDragRef, isDragging } = useDraggable({ id: props.paper.id });
  const { setNodeRef: setDropRef, isOver } = useDroppable({ id: `card:${props.paper.id}` });
  const ref = React.useCallback(
    (node: HTMLElement | null) => {
      setDragRef(node);
      setDropRef(node);
    },
    [setDragRef, setDropRef],
  );
  return (
    <li
      ref={ref}
      {...attributes}
      {...listeners}
      className={cn(
        "relative cursor-grab touch-manipulation list-none outline-none active:cursor-grabbing focus-visible:rounded-xl focus-visible:ring-[3px] focus-visible:ring-ring",
        isDragging && "opacity-40",
      )}
    >
      {isOver && !isDragging && <span className="absolute -top-1.5 right-2 left-2 h-0.5 rounded-full bg-primary" />}
      <PaperCard {...props} />
    </li>
  );
}

function Column({
  status,
  count,
  onCreate,
  children,
}: {
  status: PaperStatus;
  count: number;
  onCreate: () => void;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status}` });
  return (
    <div className="flex w-[264px] shrink-0 flex-col gap-3">
      <div className="flex items-center gap-2 px-1">
        <span className={cn("size-2 rounded-full", STATUS_ACCENT[status])} />
        <span className="truncate text-sm font-semibold">{PAPER_STATUS_LABELS[status]}</span>
        <span className="tabular text-xs text-muted-foreground">{count}</span>
        <Button
          variant="ghost"
          size="icon-sm"
          className="ml-auto"
          onClick={onCreate}
          aria-label={`Tambah paper ke ${PAPER_STATUS_LABELS[status]}`}
        >
          <Plus />
        </Button>
      </div>
      <ul
        ref={setNodeRef}
        className={cn(
          "flex min-h-40 flex-1 flex-col gap-2.5 rounded-2xl border border-dashed border-transparent bg-muted/40 p-2.5 transition-colors",
          isOver && "border-primary/40 bg-accent/60",
        )}
      >
        {children}
        {count === 0 && (
          <li className="flex flex-1 list-none items-center justify-center py-6 text-center text-xs text-muted-foreground">
            Seret paper ke sini
          </li>
        )}
      </ul>
    </div>
  );
}

export function PapersKanban({
  papers,
  today,
  onOpen,
  onCreateIn,
  onMove,
}: {
  papers: Paper[];
  today: string;
  onOpen: (p: Paper) => void;
  onCreateIn: (status: PaperStatus) => void;
  onMove: (paper: Paper, status: PaperStatus, sortOrder: number) => void;
}) {
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const byColumn = React.useMemo(() => {
    const map = new Map<PaperStatus, Paper[]>(PAPER_STATUSES.map((s) => [s, []]));
    for (const p of papers) map.get(p.status as PaperStatus)?.push(p);
    for (const list of map.values()) list.sort((a, b) => a.sort_order - b.sort_order);
    return map;
  }, [papers]);

  const active = activeId ? (papers.find((p) => p.id === activeId) ?? null) : null;

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const paper = papers.find((p) => p.id === e.active.id);
    const overId = e.over ? String(e.over.id) : null;
    if (!paper || !overId) return;
    let status: PaperStatus;
    let sortOrder: number;
    if (overId.startsWith("col:")) {
      status = overId.slice(4) as PaperStatus;
      const list = (byColumn.get(status) ?? []).filter((p) => p.id !== paper.id);
      sortOrder = list.length ? list[list.length - 1].sort_order + 1000 : 1000;
    } else {
      const target = papers.find((p) => p.id === overId.slice(5));
      if (!target || target.id === paper.id) return;
      status = target.status as PaperStatus;
      const list = (byColumn.get(status) ?? []).filter((p) => p.id !== paper.id);
      const idx = list.findIndex((p) => p.id === target.id);
      const prev = idx > 0 ? list[idx - 1].sort_order : target.sort_order - 1000;
      sortOrder = (prev + target.sort_order) / 2;
    }
    if (status === paper.status && sortOrder === paper.sort_order) return;
    onMove(paper, status, sortOrder);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={(e) => setActiveId(String(e.active.id))}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            "Tekan spasi untuk mengangkat paper, gunakan panah untuk memindahkan, lalu spasi lagi untuk meletakkan.",
        },
      }}
    >
      <div className="scrollbar-thin -mx-4 flex gap-4 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6">
        {PAPER_STATUSES.map((status) => {
          const list = byColumn.get(status) ?? [];
          return (
            <Column key={status} status={status} count={list.length} onCreate={() => onCreateIn(status)}>
              {list.map((p) => (
                <DraggablePaper key={p.id} paper={p} today={today} onOpen={onOpen} />
              ))}
            </Column>
          );
        })}
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.21, 0.61, 0.35, 1)" }}>
        {active ? (
          <div className="w-[264px]">
            <PaperCard paper={active} today={today} onOpen={() => {}} overlay />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
