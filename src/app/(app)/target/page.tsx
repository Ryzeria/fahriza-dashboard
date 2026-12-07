import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { addDays, todayJakarta } from "@/lib/date";
import { consistency } from "@/lib/habits/stats";
import { goalProgress } from "@/lib/goals/progress";
import { GoalsClient, type GoalView } from "./goals-client";

export const metadata: Metadata = { title: "Target" };

export default async function GoalsPage({ searchParams }: { searchParams: Promise<{ goal?: string }> }) {
  const { goal } = await searchParams;
  const supabase = await createClient();
  const today = todayJakarta();

  const [goals, projects, tasks, habits, logs, papers] = await Promise.all([
    supabase.from("goals").select("*").order("created_at"),
    supabase.from("projects").select("id, name, color, status, goal_id").not("goal_id", "is", null),
    supabase.from("tasks").select("project_id, status").not("project_id", "is", null),
    supabase.from("habits").select("*").not("goal_id", "is", null).eq("archived", false),
    supabase.from("habit_logs").select("habit_id, log_date, count").gte("log_date", addDays(today, -40)),
    supabase.from("papers").select("id, title, status, goal_id").not("goal_id", "is", null),
  ]);
  const err = [goals, projects, tasks, habits, logs, papers].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  const logMaps = new Map<string, Map<string, number>>();
  for (const l of logs.data ?? []) {
    if (!logMaps.has(l.habit_id)) logMaps.set(l.habit_id, new Map());
    logMaps.get(l.habit_id)!.set(l.log_date, l.count);
  }

  const views: GoalView[] = (goals.data ?? []).map((g) => {
    const linkedProjects = (projects.data ?? [])
      .filter((p) => p.goal_id === g.id)
      .map((p) => {
        const pt = (tasks.data ?? []).filter((t) => t.project_id === p.id && t.status !== "cancelled");
        return {
          id: p.id,
          name: p.name,
          color: p.color,
          status: p.status,
          total: pt.length,
          done: pt.filter((t) => t.status === "done").length,
        };
      });
    const linkedHabits = (habits.data ?? [])
      .filter((h) => h.goal_id === g.id)
      .map((h) => ({
        id: h.id,
        name: h.name,
        color: h.color,
        consistency: consistency(h, logMaps.get(h.id) ?? new Map(), today, 30),
      }));
    const linkedPapers = (papers.data ?? [])
      .filter((p) => p.goal_id === g.id)
      .map((p) => ({ id: p.id, title: p.title, status: p.status }));
    const progress = goalProgress(g.progress, { projects: linkedProjects, habits: linkedHabits, papers: linkedPapers });
    return { goal: g, projects: linkedProjects, habits: linkedHabits, papers: linkedPapers, progress };
  });

  return <GoalsClient today={today} goals={views} initialGoalId={goal ?? null} />;
}
