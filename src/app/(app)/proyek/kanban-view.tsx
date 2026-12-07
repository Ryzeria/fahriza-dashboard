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
  type DragStartEvent,
} from "@dnd-kit/core";
import { ListChecks, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { KANBAN_COLUMNS, TASK_STATUS_LABELS, type TaskStatus } from "@/lib/tasks/constants";
import { DueBadge, LabelChips, PriorityIcon, ProjectDot } from "./shared";
import { TaskMenu } from "./task-menu";
import type { Label, Project, Task } from "./types";
import type { TaskHandlers } from "./workspace";

const COLUMN_ACCENT: Record<TaskStatus, string> = {
  todo: "bg-muted-foreground/50",
  in_progress: "bg-info",
  review: "bg-warning",
  done: "bg-success",
  cancelled: "bg-muted-foreground/30",
};

type CardProps = {
  task: Task;
  allTasks: Task[];
  labels: Map<string, Label>;
  projects: Map<string, Project>;
  showProject: boolean;
  today: string;
  handlers: TaskHandlers;
};

function CardBody({
  task,
  allTasks,
  labels,
  projects,
  showProject,
  today,
  handlers,
  overlay,
}: CardProps & { overlay?: boolean }) {
  const subtasks = allTasks.filter((s) => s.parent_id === task.id);
  const subDone = subtasks.filter((s) => s.status === "done").length;
  const project = task.project_id ? projects.get(task.project_id) : null;
  return (
    <div
      className={cn(
        "flex flex-col gap-2.5 rounded-xl border bg-card p-3 text-left shadow-card transition-shadow",
        overlay ? "rotate-2 shadow-xl" : "hover:shadow-card-hover",
      )}
    >
      <div className="flex items-start gap-2">
        <PriorityIcon priority={task.priority} className="mt-0.5" />
        <button
          type="button"
          onClick={() => handlers.onEdit(task)}
          onPointerDown={(e) => e.stopPropagation()}
          className={cn(
            "min-w-0 flex-1 text-left text-sm leading-snug font-medium hover:underline",
            task.status === "done" && "text-muted-foreground line-through",
          )}
        >
          {task.title}
        </button>
        <div onPointerDown={(e) => e.stopPropagation()}>
          <TaskMenu task={task} handlers={handlers} />
        </div>
      </div>
      <LabelChips ids={task.label_ids} labels={labels} />
      {(showProject && project) || task.due_at || subtasks.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {showProject && project && (
            <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
              <ProjectDot color={project.color} className="size-2" />
              <span className="truncate">{project.name}</span>
            </span>
          )}
          {subtasks.length > 0 && (
            <span className="tabular text-xs text-muted-foreground">
              {subDone}/{subtasks.length} subtugas
            </span>
          )}
          <span className="ml-auto">
            <DueBadge dueAt={task.due_at} today={today} done={task.status === "done"} />
          </span>
        </div>
      ) : null}
      {task.parent_id && (
        <p className="truncate text-[11px] text-muted-foreground">
          Subtugas dari {allTasks.find((t) => t.id === task.parent_id)?.title ?? "tugas lain"}
        </p>
      )}
    </div>
  );
}

function DraggableCard(props: CardProps) {
  const { attributes, listeners, setNodeRef: setDragRef, isDragging } = useDraggable({ id: props.task.id });
  const { setNodeRef: setDropRef, isOver } = useDroppable({ id: `card:${props.task.id}` });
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
      <CardBody {...props} />
    </li>
  );
}

function Column({
  status,
  count,
  children,
  onCreate,
}: {
  status: TaskStatus;
  count: number;
  children: React.ReactNode;
  onCreate: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status}` });
  return (
    <div className="flex w-[280px] shrink-0 flex-col gap-3 md:w-auto md:min-w-0 md:flex-1">
      <div className="flex items-center gap-2 px-1">
        <span className={cn("size-2 rounded-full", COLUMN_ACCENT[status])} />
        <span className="text-sm font-semibold">{TASK_STATUS_LABELS[status]}</span>
        <span className="tabular text-xs text-muted-foreground">{count}</span>
        <Button
          variant="ghost"
          size="icon-sm"
          className="ml-auto"
          onClick={onCreate}
          aria-label={`Tambah tugas ke ${TASK_STATUS_LABELS[status]}`}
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
          <li className="flex flex-1 list-none flex-col items-center justify-center gap-1 py-6 text-center text-xs text-muted-foreground">
            <ListChecks className="size-4" />
            Seret tugas ke sini
          </li>
        )}
      </ul>
    </div>
  );
}

export function KanbanView({
  tasks,
  allTasks,
  labels,
  projects,
  showProject,
  today,
  handlers,
  onCreateIn,
}: {
  tasks: Task[];
  allTasks: Task[];
  labels: Map<string, Label>;
  projects: Map<string, Project>;
  showProject: boolean;
  today: string;
  handlers: TaskHandlers;
  onCreateIn: (status: TaskStatus) => void;
}) {
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const byColumn = React.useMemo(() => {
    const map = new Map<TaskStatus, Task[]>(KANBAN_COLUMNS.map((s) => [s, []]));
    for (const t of tasks) map.get(t.status as TaskStatus)?.push(t);
    for (const list of map.values()) list.sort((a, b) => a.sort_order - b.sort_order);
    return map;
  }, [tasks]);

  const active = activeId ? (tasks.find((t) => t.id === activeId) ?? null) : null;
  const cardProps = { allTasks, labels, projects, showProject, today, handlers };

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const task = tasks.find((t) => t.id === e.active.id);
    const overId = e.over ? String(e.over.id) : null;
    if (!task || !overId) return;

    let status: TaskStatus;
    let sortOrder: number;
    if (overId.startsWith("col:")) {
      status = overId.slice(4) as TaskStatus;
      const list = (byColumn.get(status) ?? []).filter((t) => t.id !== task.id);
      sortOrder = list.length ? list[list.length - 1].sort_order + 1000 : 1000;
    } else {
      const targetId = overId.slice(5);
      if (targetId === task.id) return;
      const target = tasks.find((t) => t.id === targetId);
      if (!target) return;
      status = target.status as TaskStatus;
      const list = (byColumn.get(status) ?? []).filter((t) => t.id !== task.id);
      const idx = list.findIndex((t) => t.id === target.id);
      const prev = idx > 0 ? list[idx - 1].sort_order : target.sort_order - 1000;
      sortOrder = (prev + target.sort_order) / 2;
    }
    if (status === task.status && sortOrder === task.sort_order) return;
    handlers.onMove(task, status, sortOrder);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            "Tekan spasi untuk mengangkat tugas, gunakan panah untuk memindahkan, lalu spasi lagi untuk meletakkan.",
        },
      }}
    >
      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 md:mx-0 md:px-0">
        {KANBAN_COLUMNS.map((status) => {
          const list = byColumn.get(status) ?? [];
          return (
            <Column key={status} status={status} count={list.length} onCreate={() => onCreateIn(status)}>
              {list.map((t) => (
                <DraggableCard key={t.id} task={t} {...cardProps} />
              ))}
            </Column>
          );
        })}
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.21, 0.61, 0.35, 1)" }}>
        {active ? <CardBody task={active} {...cardProps} overlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}
