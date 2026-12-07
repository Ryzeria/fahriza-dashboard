import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { addDays, todayJakarta } from "@/lib/date";
import { HabitsClient } from "./habits-client";

export const metadata: Metadata = { title: "Habit" };

export default async function HabitsPage({ searchParams }: { searchParams: Promise<{ habit?: string }> }) {
  const { habit } = await searchParams;
  const supabase = await createClient();
  const today = todayJakarta();
  const since = addDays(today, -380);

  const [habits, logs, goals, profile] = await Promise.all([
    supabase.from("habits").select("*").order("sort_order").order("created_at"),
    supabase.from("habit_logs").select("habit_id, log_date, count").gte("log_date", since),
    supabase.from("goals").select("id, title").in("status", ["active", "paused"]).order("title"),
    supabase.from("profiles").select("week_starts_on").maybeSingle(),
  ]);
  const err = [habits, logs, goals].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  return (
    <HabitsClient
      today={today}
      habits={habits.data ?? []}
      logs={logs.data ?? []}
      goals={goals.data ?? []}
      weekStartsOn={profile.data?.week_starts_on ?? 1}
      initialHabitId={habit ?? null}
    />
  );
}
