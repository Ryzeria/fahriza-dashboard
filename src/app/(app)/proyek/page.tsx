import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { addDays, startOfJakartaDay, todayJakarta } from "@/lib/date";
import { ProjectsWorkspace } from "./workspace";
import type { Task, View } from "./types";

export const metadata: Metadata = { title: "Proyek & Tugas" };

const VIEWS: View[] = ["list", "kanban", "timeline", "stats"];

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; task?: string; view?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const today = todayJakarta();
  const since = startOfJakartaDay(addDays(today, -60)).toISOString();

  const [projects, labels, tasks, taskLabels, entries, goals, profile] = await Promise.all([
    supabase.from("projects").select("*").order("sort_order").order("created_at"),
    supabase.from("labels").select("*").order("name"),
    supabase.from("tasks").select("*").order("sort_order").order("created_at"),
    supabase.from("task_labels").select("task_id, label_id"),
    supabase
      .from("time_entries")
      .select("*")
      .or(`started_at.gte.${since},ended_at.is.null`)
      .order("started_at", { ascending: false }),
    supabase.from("goals").select("id, title").in("status", ["active", "paused"]).order("title"),
    supabase.from("profiles").select("pomodoro_work_min, pomodoro_break_min").maybeSingle(),
  ]);

  const firstError = [projects, labels, tasks, taskLabels, entries, goals].find((r) => r.error)?.error;
  if (firstError) throw new Error(firstError.message);

  const labelsByTask = new Map<string, string[]>();
  for (const tl of taskLabels.data ?? []) {
    labelsByTask.set(tl.task_id, [...(labelsByTask.get(tl.task_id) ?? []), tl.label_id]);
  }
  const taskList: Task[] = (tasks.data ?? []).map((t) => ({ ...t, label_ids: labelsByTask.get(t.id) ?? [] }));

  const initialView = VIEWS.includes(params.view as View) ? (params.view as View) : "list";

  return (
    <ProjectsWorkspace
      today={today}
      projects={projects.data ?? []}
      labels={labels.data ?? []}
      tasks={taskList}
      entries={entries.data ?? []}
      goals={goals.data ?? []}
      pomodoro={{
        workMin: profile.data?.pomodoro_work_min ?? 25,
        breakMin: profile.data?.pomodoro_break_min ?? 5,
      }}
      initialProjectId={params.project ?? null}
      initialTaskId={params.task ?? null}
      initialView={initialView}
    />
  );
}
