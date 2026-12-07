"use client";

import { AlarmClock, ArrowDown, ArrowUp, ChevronsUp, Minus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatDate, formatTime, relativeDue, toJakartaDateString } from "@/lib/date";
import { TASK_PRIORITY_LABELS, type TaskPriority } from "@/lib/tasks/constants";
import type { Label } from "./types";

const PRIORITY_STYLE: Record<TaskPriority, { icon: typeof ArrowUp; className: string }> = {
  urgent: { icon: ChevronsUp, className: "text-destructive" },
  high: { icon: ArrowUp, className: "text-[color:var(--warning)]" },
  medium: { icon: Minus, className: "text-info" },
  low: { icon: ArrowDown, className: "text-muted-foreground" },
};

export function PriorityIcon({ priority, className }: { priority: string; className?: string }) {
  const style = PRIORITY_STYLE[priority as TaskPriority] ?? PRIORITY_STYLE.medium;
  const Icon = style.icon;
  return (
    <span title={`Prioritas ${TASK_PRIORITY_LABELS[priority as TaskPriority] ?? priority}`} className="inline-flex">
      <Icon
        className={cn("size-4", style.className, className)}
        aria-label={TASK_PRIORITY_LABELS[priority as TaskPriority]}
      />
    </span>
  );
}

export function DueBadge({ dueAt, today, done }: { dueAt: string | null; today: string; done?: boolean }) {
  if (!dueAt) return null;
  const date = toJakartaDateString(new Date(dueAt));
  const rel = relativeDue(date, today);
  const overdue = !done && rel.startsWith("Terlambat");
  const soon = !done && (rel === "Hari ini" || rel === "Besok");
  const time = formatTime(dueAt);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs whitespace-nowrap",
        overdue
          ? "font-medium text-destructive"
          : soon
            ? "font-medium text-[color:var(--warning)]"
            : "text-muted-foreground",
      )}
      title={`${formatDate(dueAt, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}${time !== "23:59" ? `, ${time}` : ""}`}
    >
      <AlarmClock className="size-3.5" />
      {Math.abs(Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) <= 7 * 86_400_000
        ? rel
        : formatDate(dueAt, { day: "numeric", month: "short" })}
    </span>
  );
}

export function LabelChips({ ids, labels, max = 3 }: { ids: string[]; labels: Map<string, Label>; max?: number }) {
  if (!ids.length) return null;
  const shown = ids.slice(0, max);
  return (
    <span className="flex flex-wrap items-center gap-1">
      {shown.map((id) => {
        const l = labels.get(id);
        if (!l) return null;
        return (
          <Badge
            key={id}
            variant="outline"
            className="gap-1 border-transparent px-1.5 py-0 text-[11px]"
            style={{ backgroundColor: `${l.color}1f`, color: l.color }}
          >
            {l.name}
          </Badge>
        );
      })}
      {ids.length > max && <span className="text-[11px] text-muted-foreground">+{ids.length - max}</span>}
    </span>
  );
}

export function ProjectDot({ color, className }: { color: string; className?: string }) {
  return (
    <span className={cn("inline-block size-2.5 shrink-0 rounded-full", className)} style={{ backgroundColor: color }} />
  );
}
