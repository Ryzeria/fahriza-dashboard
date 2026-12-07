"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BarChart3, FolderPlus, GanttChartSquare, KanbanSquare, List, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { useConfirm } from "@/components/layout/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  PRIORITY_RANK,
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/tasks/constants";
import { deleteTask, moveTask, setTaskDone } from "./actions";
import { FocusTimer } from "./focus-timer";
import { KanbanView } from "./kanban-view";
import { LabelManager } from "./label-manager";
import { ListView } from "./list-view";
import { ProjectDialog } from "./project-dialog";
import { ProjectList } from "./project-list";
import { StatsView } from "./stats-view";
import { TaskDialog, type TaskDefaults } from "./task-dialog";
import { TimelineView } from "./timeline-view";
import type { GoalOption, Label, Project, Task, TimeEntry, View } from "./types";

type OptimisticAction = { type: "update"; id: string; patch: Partial<Task> } | { type: "delete"; id: string };

function reducer(state: Task[], action: OptimisticAction): Task[] {
  if (action.type === "delete") return state.filter((t) => t.id !== action.id && t.parent_id !== action.id);
  return state.map((t) => (t.id === action.id ? { ...t, ...action.patch } : t));
}

export type TaskHandlers = {
  onToggleDone: (task: Task, done: boolean) => void;
  onMove: (task: Task, status: TaskStatus, sortOrder: number) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onAddSubtask: (parent: Task) => void;
  onStartTimer: (task: Task) => void;
};

export function ProjectsWorkspace({
  today,
  projects,
  labels,
  tasks,
  entries,
  goals,
  pomodoro,
  initialProjectId,
  initialTaskId,
  initialView,
}: {
  today: string;
  projects: Project[];
  labels: Label[];
  tasks: Task[];
  entries: TimeEntry[];
  goals: GoalOption[];
  pomodoro: { workMin: number; breakMin: number };
  initialProjectId: string | null;
  initialTaskId: string | null;
  initialView: View;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [, startTransition] = React.useTransition();
  const [optimisticTasks, applyOptimistic] = React.useOptimistic(tasks, reducer);

  const [view, setView] = React.useState<View>(initialView);
  const [projectFilter, setProjectFilter] = React.useState<string>(
    initialProjectId && projects.some((p) => p.id === initialProjectId) ? initialProjectId : "all",
  );
  const [search, setSearch] = React.useState("");
  const [priorityFilter, setPriorityFilter] = React.useState<string>("all");
  const [labelFilter, setLabelFilter] = React.useState<string>("all");
  const [showDone, setShowDone] = React.useState(true);

  const initialTask = initialTaskId ? (tasks.find((t) => t.id === initialTaskId) ?? null) : null;
  const [taskDialog, setTaskDialog] = React.useState<{
    key: number;
    task: Task | null;
    defaults?: TaskDefaults;
  } | null>(initialTask ? { key: 0, task: initialTask } : null);
  const [projectDialog, setProjectDialog] = React.useState<{ key: number; project: Project | null } | null>(null);
  const [timerTaskId, setTimerTaskId] = React.useState<string | null>(null);

  const labelMap = React.useMemo(() => new Map(labels.map((l) => [l.id, l])), [labels]);
  const projectMap = React.useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const filteredTasks = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return optimisticTasks
      .filter((t) => {
        if (projectFilter === "none" && t.project_id) return false;
        if (projectFilter !== "all" && projectFilter !== "none" && t.project_id !== projectFilter) return false;
        if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
        if (labelFilter !== "all" && !t.label_ids.includes(labelFilter)) return false;
        if (!showDone && (t.status === "done" || t.status === "cancelled")) return false;
        if (q && !`${t.title} ${t.description ?? ""}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const ad = a.due_at ?? "9999";
        const bd = b.due_at ?? "9999";
        if (ad !== bd) return ad.localeCompare(bd);
        const pr = PRIORITY_RANK[a.priority as TaskPriority] - PRIORITY_RANK[b.priority as TaskPriority];
        if (pr !== 0) return pr;
        return a.sort_order - b.sort_order;
      });
  }, [optimisticTasks, projectFilter, priorityFilter, labelFilter, showDone, search]);

  const hasFilters = search || priorityFilter !== "all" || labelFilter !== "all" || !showDone;

  const run = React.useCallback(
    (optimistic: OptimisticAction, action: () => Promise<{ ok: boolean; error?: string }>, success?: string) => {
      startTransition(async () => {
        applyOptimistic(optimistic);
        const res = await action();
        if (!res.ok) toast.error(res.error ?? "Gagal menyimpan");
        else if (success) toast.success(success);
        router.refresh();
      });
    },
    [applyOptimistic, router],
  );

  const handlers: TaskHandlers = React.useMemo(
    () => ({
      onToggleDone: (task, done) =>
        run(
          {
            type: "update",
            id: task.id,
            patch: { status: done ? "done" : "todo", completed_at: done ? new Date().toISOString() : null },
          },
          () => setTaskDone(task.id, done),
        ),
      onMove: (task, status, sortOrder) =>
        run({ type: "update", id: task.id, patch: { status, sort_order: sortOrder } }, () =>
          moveTask({ id: task.id, status, sort_order: sortOrder }),
        ),
      onEdit: (task) => setTaskDialog({ key: Date.now(), task }),
      onDelete: async (task) => {
        const subCount = optimisticTasks.filter((t) => t.parent_id === task.id).length;
        const ok = await confirm({
          title: "Hapus tugas?",
          description: `"${task.title}"${subCount ? ` beserta ${subCount} subtugas` : ""} akan dihapus permanen.`,
        });
        if (ok) run({ type: "delete", id: task.id }, () => deleteTask(task.id), "Tugas dihapus");
      },
      onAddSubtask: (parent) =>
        setTaskDialog({
          key: Date.now(),
          task: null,
          defaults: { parent_id: parent.id, project_id: parent.project_id },
        }),
      onStartTimer: (task) => setTimerTaskId(task.id),
    }),
    [run, confirm, optimisticTasks],
  );

  const newTask = () =>
    setTaskDialog({
      key: Date.now(),
      task: null,
      defaults: { project_id: projectFilter !== "all" && projectFilter !== "none" ? projectFilter : null },
    });

  const selectedProject = projectMap.get(projectFilter) ?? null;

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Proyek & Tugas"
        description="Kelola proyek, tugas, subtugas, dan waktu fokus dalam satu tempat."
        actions={
          <>
            <Button variant="outline" onClick={() => setProjectDialog({ key: Date.now(), project: null })}>
              <FolderPlus /> Proyek baru
            </Button>
            <Button onClick={newTask}>
              <Plus /> Tugas baru
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[260px_1fr] lg:grid-rows-[auto_1fr] lg:items-start">
        <aside className="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-start-1">
          <ProjectList
            projects={projects}
            tasks={optimisticTasks}
            selected={projectFilter}
            onSelect={setProjectFilter}
            onEdit={(p) => setProjectDialog({ key: Date.now(), project: p })}
            onCreate={() => setProjectDialog({ key: Date.now(), project: null })}
          />
        </aside>

        <section className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {selectedProject && (
            <div className="flex animate-fade-in items-start gap-3 rounded-2xl border bg-card p-4 shadow-card">
              <span className="mt-1 size-3 shrink-0 rounded-full" style={{ backgroundColor: selectedProject.color }} />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="font-semibold">{selectedProject.name}</p>
                {selectedProject.description && (
                  <p className="text-sm whitespace-pre-line text-muted-foreground">{selectedProject.description}</p>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setProjectDialog({ key: Date.now(), project: selectedProject })}
              >
                Ubah
              </Button>
            </div>
          )}

          <Tabs value={view} onValueChange={(v) => setView(v as View)} className="gap-4">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <TabsList className="w-full sm:w-fit">
                <TabsTrigger value="list">
                  <List /> <span className="hidden sm:inline">List</span>
                </TabsTrigger>
                <TabsTrigger value="kanban">
                  <KanbanSquare /> <span className="hidden sm:inline">Kanban</span>
                </TabsTrigger>
                <TabsTrigger value="timeline">
                  <GanttChartSquare /> <span className="hidden sm:inline">Timeline</span>
                </TabsTrigger>
                <TabsTrigger value="stats">
                  <BarChart3 /> <span className="hidden sm:inline">Statistik</span>
                </TabsTrigger>
              </TabsList>

              {view !== "stats" && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-0 basis-full sm:basis-auto sm:w-56 sm:flex-none">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari tugas..."
                      className="pl-8"
                      aria-label="Cari tugas"
                    />
                  </div>
                  <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                    <SelectTrigger className="w-[140px]" aria-label="Filter prioritas">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua prioritas</SelectItem>
                      {TASK_PRIORITIES.map((p) => (
                        <SelectItem key={p} value={p}>
                          {TASK_PRIORITY_LABELS[p]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={labelFilter} onValueChange={setLabelFilter}>
                    <SelectTrigger className="w-[130px]" aria-label="Filter label">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua label</SelectItem>
                      {labels.map((l) => (
                        <SelectItem key={l.id} value={l.id}>
                          {l.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant={showDone ? "outline" : "secondary"}
                    size="sm"
                    className="h-9"
                    onClick={() => setShowDone((v) => !v)}
                  >
                    {showDone ? "Sembunyikan selesai" : "Tampilkan selesai"}
                  </Button>
                  <LabelManager labels={labels} />
                  {hasFilters && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-9"
                      onClick={() => {
                        setSearch("");
                        setPriorityFilter("all");
                        setLabelFilter("all");
                        setShowDone(true);
                      }}
                    >
                      <X /> Reset
                    </Button>
                  )}
                </div>
              )}
            </div>

            <TabsContent value="list">
              <ListView
                tasks={filteredTasks}
                allTasks={optimisticTasks}
                labels={labelMap}
                projects={projectMap}
                showProject={projectFilter === "all"}
                today={today}
                handlers={handlers}
                onCreate={newTask}
                filtered={Boolean(hasFilters)}
              />
            </TabsContent>
            <TabsContent value="kanban">
              <KanbanView
                tasks={filteredTasks}
                allTasks={optimisticTasks}
                labels={labelMap}
                projects={projectMap}
                showProject={projectFilter === "all"}
                today={today}
                handlers={handlers}
                onCreateIn={(status) =>
                  setTaskDialog({
                    key: Date.now(),
                    task: null,
                    defaults: {
                      status,
                      project_id: projectFilter !== "all" && projectFilter !== "none" ? projectFilter : null,
                    },
                  })
                }
              />
            </TabsContent>
            <TabsContent value="timeline">
              <TimelineView
                tasks={filteredTasks}
                projects={projectFilter === "all" ? projects : projects.filter((p) => p.id === projectFilter)}
                today={today}
                onEditTask={handlers.onEdit}
                onEditProject={(p) => setProjectDialog({ key: Date.now(), project: p })}
              />
            </TabsContent>
            <TabsContent value="stats">
              <StatsView
                tasks={projectFilter === "all" ? optimisticTasks : filteredTasks}
                entries={
                  projectFilter === "all"
                    ? entries
                    : entries.filter((e) => (projectFilter === "none" ? !e.project_id : e.project_id === projectFilter))
                }
                projects={projectMap}
                allTasks={optimisticTasks}
                today={today}
              />
            </TabsContent>
          </Tabs>
        </section>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <FocusTimer
            today={today}
            tasks={optimisticTasks}
            entries={entries}
            pomodoro={pomodoro}
            requestedTaskId={timerTaskId}
            onRequestHandled={() => setTimerTaskId(null)}
          />
        </div>
      </div>

      {taskDialog && (
        <TaskDialog
          key={taskDialog.key}
          open
          onOpenChange={(open) => !open && setTaskDialog(null)}
          task={taskDialog.task}
          defaults={taskDialog.defaults}
          projects={projects}
          labels={labels}
          tasks={optimisticTasks}
          entries={entries}
          today={today}
          handlers={handlers}
          onOpenTask={(t) => setTaskDialog({ key: Date.now(), task: t })}
        />
      )}
      {projectDialog && (
        <ProjectDialog
          key={projectDialog.key}
          open
          onOpenChange={(open) => !open && setProjectDialog(null)}
          project={projectDialog.project}
          goals={goals}
          taskCount={
            projectDialog.project ? optimisticTasks.filter((t) => t.project_id === projectDialog.project!.id).length : 0
          }
          onDeleted={() => setProjectFilter("all")}
          onCreated={(id) => setProjectFilter(id)}
        />
      )}
    </div>
  );
}
