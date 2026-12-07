"use client";

import * as React from "react";
import { ChevronDown, ChevronRight, ListChecks, Plus } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { TASK_STATUS_LABELS, type TaskStatus } from "@/lib/tasks/constants";
import { DueBadge, LabelChips, PriorityIcon, ProjectDot } from "./shared";
import { TaskMenu } from "./task-menu";
import type { Label, Project, Task } from "./types";
import type { TaskHandlers } from "./workspace";

const GROUPS: TaskStatus[] = ["in_progress", "review", "todo", "done", "cancelled"];

function TaskRow({
  task,
  subtasks,
  labels,
  projects,
  showProject,
  today,
  handlers,
  depth = 0,
}: {
  task: Task;
  subtasks: Task[];
  labels: Map<string, Label>;
  projects: Map<string, Project>;
  showProject: boolean;
  today: string;
  handlers: TaskHandlers;
  depth?: number;
}) {
  const [expanded, setExpanded] = React.useState(true);
  const done = task.status === "done";
  const project = task.project_id ? projects.get(task.project_id) : null;
  const subDone = subtasks.filter((s) => s.status === "done").length;

  return (
    <>
      <li
        className={cn(
          "group flex items-center gap-2.5 border-b px-3 py-2.5 transition-colors last:border-b-0 hover:bg-accent/40",
          depth > 0 && "bg-muted/20 pl-10",
        )}
      >
        {depth === 0 && subtasks.length > 0 ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="-ml-1 rounded p-0.5 text-muted-foreground hover:bg-accent"
            aria-label={expanded ? "Ciutkan subtugas" : "Tampilkan subtugas"}
          >
            {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
          </button>
        ) : (
          depth === 0 && <span className="w-[18px]" />
        )}
        <Checkbox
          checked={done}
          onCheckedChange={(v) => handlers.onToggleDone(task, v === true)}
          aria-label={`Tandai ${task.title} ${done ? "belum selesai" : "selesai"}`}
        />
        <PriorityIcon priority={task.priority} />
        <button
          type="button"
          onClick={() => handlers.onEdit(task)}
          className="flex min-w-0 flex-1 flex-col items-start gap-1 text-left sm:flex-row sm:items-center sm:gap-2.5"
        >
          <span className={cn("truncate text-sm font-medium", done && "text-muted-foreground line-through")}>
            {task.title}
          </span>
          <span className="flex flex-wrap items-center gap-2">
            {showProject && project && (
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ProjectDot color={project.color} className="size-2" />
                {project.name}
              </span>
            )}
            <LabelChips ids={task.label_ids} labels={labels} />
            {subtasks.length > 0 && (
              <span className="tabular text-xs text-muted-foreground">
                {subDone}/{subtasks.length} subtugas
              </span>
            )}
          </span>
        </button>
        <DueBadge dueAt={task.due_at} today={today} done={done} />
        <TaskMenu task={task} handlers={handlers} />
      </li>
      {expanded &&
        subtasks.map((s) => (
          <TaskRow
            key={s.id}
            task={s}
            subtasks={[]}
            labels={labels}
            projects={projects}
            showProject={false}
            today={today}
            handlers={handlers}
            depth={1}
          />
        ))}
    </>
  );
}

export function ListView({
  tasks,
  allTasks,
  labels,
  projects,
  showProject,
  today,
  handlers,
  onCreate,
  filtered,
}: {
  tasks: Task[];
  allTasks: Task[];
  labels: Map<string, Label>;
  projects: Map<string, Project>;
  showProject: boolean;
  today: string;
  handlers: TaskHandlers;
  onCreate: () => void;
  filtered: boolean;
}) {
  const [collapsed, setCollapsed] = React.useState<Record<string, boolean>>({ done: true, cancelled: true });
  const visibleIds = new Set(tasks.map((t) => t.id));
  // Subtugas tampil di bawah induknya; subtugas yang induknya tersaring tampil sendiri.
  const roots = tasks.filter((t) => !t.parent_id || !visibleIds.has(t.parent_id));

  if (tasks.length === 0) {
    return (
      <EmptyState
        icon={ListChecks}
        title={filtered ? "Tidak ada tugas yang cocok" : "Belum ada tugas"}
        description={
          filtered
            ? "Ubah atau reset filter untuk melihat tugas lain."
            : "Tambahkan tugas pertama. Kamu bisa memberi prioritas, label, tenggat, dan subtugas."
        }
        action={
          !filtered && (
            <Button onClick={onCreate}>
              <Plus /> Tambah tugas
            </Button>
          )
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {GROUPS.map((status) => {
        const items = roots.filter((t) => t.status === status);
        if (!items.length) return null;
        const isCollapsed = collapsed[status];
        return (
          <section key={status} className="animate-fade-in overflow-hidden rounded-2xl border bg-card shadow-card">
            <button
              type="button"
              onClick={() => setCollapsed((c) => ({ ...c, [status]: !c[status] }))}
              className="flex w-full items-center gap-2 border-b bg-muted/30 px-4 py-2.5 text-left"
            >
              {isCollapsed ? (
                <ChevronRight className="size-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="size-4 text-muted-foreground" />
              )}
              <span className="text-sm font-semibold">{TASK_STATUS_LABELS[status]}</span>
              <span className="tabular rounded-full bg-background px-2 py-0.5 text-xs text-muted-foreground">
                {items.length}
              </span>
            </button>
            {!isCollapsed && (
              <ul>
                {items.map((t) => (
                  <TaskRow
                    key={t.id}
                    task={t}
                    subtasks={allTasks.filter((s) => s.parent_id === t.id && visibleIds.has(s.id))}
                    labels={labels}
                    projects={projects}
                    showProject={showProject}
                    today={today}
                    handlers={handlers}
                  />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
