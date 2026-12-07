"use client";

import { FolderKanban, Inbox, Layers, MoreHorizontal, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PROJECT_STATUS_LABELS, type ProjectStatus } from "@/lib/tasks/constants";
import type { Project, Task } from "./types";

function Item({
  active,
  onClick,
  icon,
  label,
  count,
  progress,
  sub,
  onEdit,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  count: number;
  progress?: number;
  sub?: string;
  onEdit?: () => void;
}) {
  return (
    <div
      className={cn(
        "group relative flex shrink-0 items-center rounded-lg transition-colors lg:shrink",
        active ? "bg-accent text-accent-foreground" : "hover:bg-accent/60",
      )}
    >
      <button
        type="button"
        onClick={onClick}
        className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-2 text-left"
      >
        {icon}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium">{label}</span>
          {sub && <span className="hidden truncate text-[11px] text-muted-foreground lg:block">{sub}</span>}
          {progress !== undefined && (
            <span className="mt-1 hidden h-1 w-full overflow-hidden rounded-full bg-muted lg:block">
              <span
                className="block h-full rounded-full bg-primary/70"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </span>
          )}
        </span>
        <span className="tabular text-xs text-muted-foreground">{count}</span>
      </button>
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          className="mr-1 hidden rounded-md p-1 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-background focus-visible:opacity-100 lg:block"
          aria-label={`Ubah proyek ${label}`}
        >
          <MoreHorizontal className="size-4" />
        </button>
      )}
    </div>
  );
}

export function ProjectList({
  projects,
  tasks,
  selected,
  onSelect,
  onEdit,
  onCreate,
}: {
  projects: Project[];
  tasks: Task[];
  selected: string;
  onSelect: (id: string) => void;
  onEdit: (p: Project) => void;
  onCreate: () => void;
}) {
  const open = (list: Task[]) => list.filter((t) => t.status !== "done" && t.status !== "cancelled").length;
  const visible = projects.filter((p) => p.status !== "archived" || p.id === selected);
  const archived = projects.filter((p) => p.status === "archived" && p.id !== selected);

  return (
    <div className="rounded-2xl border bg-card p-2 shadow-card">
      <div className="hidden items-center justify-between px-2.5 pt-1.5 pb-2 lg:flex">
        <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Proyek</span>
        <Button variant="ghost" size="icon-sm" onClick={onCreate} aria-label="Proyek baru">
          <Plus />
        </Button>
      </div>
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
        <Item
          active={selected === "all"}
          onClick={() => onSelect("all")}
          icon={<Layers className="size-4 text-muted-foreground" />}
          label="Semua tugas"
          count={open(tasks)}
        />
        <Item
          active={selected === "none"}
          onClick={() => onSelect("none")}
          icon={<Inbox className="size-4 text-muted-foreground" />}
          label="Tanpa proyek"
          count={open(tasks.filter((t) => !t.project_id))}
        />
        {visible.map((p) => {
          const pt = tasks.filter((t) => t.project_id === p.id && t.status !== "cancelled");
          const done = pt.filter((t) => t.status === "done").length;
          return (
            <Item
              key={p.id}
              active={selected === p.id}
              onClick={() => onSelect(p.id)}
              icon={<span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />}
              label={p.name}
              sub={PROJECT_STATUS_LABELS[p.status as ProjectStatus]}
              count={pt.length - done}
              progress={pt.length ? done / pt.length : 0}
              onEdit={() => onEdit(p)}
            />
          );
        })}
        {projects.length === 0 && (
          <button
            type="button"
            onClick={onCreate}
            className="hidden flex-col items-center gap-2 rounded-lg border border-dashed px-3 py-5 text-center text-sm text-muted-foreground transition-colors hover:bg-accent/50 lg:flex"
          >
            <FolderKanban className="size-5" />
            Buat proyek pertamamu untuk mengelompokkan tugas
          </button>
        )}
        {archived.length > 0 && (
          <p className="hidden px-2.5 pt-2 text-[11px] text-muted-foreground lg:block">
            {archived.length} proyek diarsipkan
          </p>
        )}
      </div>
    </div>
  );
}
