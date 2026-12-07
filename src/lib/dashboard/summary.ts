import "server-only";
import { createClient } from "@/lib/supabase/server";
import { addDays, dayOfWeek, endOfJakartaDay, startOfJakartaDay, todayJakarta } from "@/lib/date";
import {
  ageFromBirthDate,
  bmrMifflinStJeor,
  calorieTarget,
  tdee,
  type ActivityLevel,
  type Sex,
} from "@/lib/health/calculations";

export type DeadlineItem = {
  id: string;
  title: string;
  source: "Tugas" | "Kuliah" | "Paper";
  dueDate: string;
  dueAt: string | null;
  priority?: string;
  href: string;
};

export type AgendaItem = {
  id: string;
  title: string;
  startAt: string | null;
  endAt: string | null;
  allDay: boolean;
  color: string;
  kind: "event" | "course";
  location?: string | null;
};

export const PAPER_STATUS_LABELS: Record<string, string> = {
  idea: "Ide / scope",
  literature_review: "Literature review",
  data_processing: "Data processing",
  writing: "Writing",
  internal_review: "Internal review",
  submitted: "Submitted",
  under_review: "Under review",
  revision: "Revision",
  accepted: "Accepted",
  rejected: "Rejected",
  published: "Published",
};

function toDateString(value: string): string {
  return value.slice(0, 10);
}

/** Mengumpulkan seluruh ringkasan beranda secara paralel. */
export async function getTodaySummary() {
  const supabase = await createClient();
  const today = todayJakarta();
  const dayStart = startOfJakartaDay(today).toISOString();
  const dayEnd = endOfJakartaDay(today).toISOString();
  const horizon = endOfJakartaDay(addDays(today, 14)).toISOString();
  const dow = dayOfWeek(today);

  const [
    tasksRes,
    overdueRes,
    assignmentsRes,
    papersDueRes,
    eventsRes,
    coursesRes,
    habitsRes,
    habitLogsRes,
    papersRes,
    mealsRes,
    exerciseRes,
    waterRes,
    weightsRes,
    profileRes,
    watchlistRes,
  ] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, title, due_at, priority")
      .not("status", "in", "(done,cancelled)")
      .not("due_at", "is", null)
      .lte("due_at", horizon)
      .order("due_at", { ascending: true })
      .limit(8),
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .not("status", "in", "(done,cancelled)")
      .lt("due_at", dayStart),
    supabase
      .from("course_assignments")
      .select("id, title, due_at, courses(name)")
      .in("status", ["todo", "in_progress"])
      .not("due_at", "is", null)
      .lte("due_at", horizon)
      .order("due_at", { ascending: true })
      .limit(6),
    supabase
      .from("papers")
      .select("id, title, target_date")
      .not("status", "in", "(submitted,under_review,accepted,rejected,published)")
      .not("target_date", "is", null)
      .lte("target_date", addDays(today, 30))
      .order("target_date", { ascending: true })
      .limit(4),
    supabase
      .from("events")
      .select("id, title, start_at, end_at, all_day, color, location")
      .lte("start_at", dayEnd)
      .gte("end_at", dayStart)
      .order("start_at", { ascending: true })
      .limit(10),
    supabase
      .from("courses")
      .select("id, name, start_time, end_time, room, color, start_date, end_date")
      .eq("day_of_week", dow),
    supabase
      .from("habits")
      .select("id, name, color, target_count, frequency, days_of_week")
      .eq("archived", false)
      .order("sort_order"),
    supabase.from("habit_logs").select("habit_id, count").eq("log_date", today),
    supabase.from("papers").select("status"),
    supabase.from("meal_logs").select("kcal, protein_g, carbs_g, fat_g").eq("log_date", today),
    supabase.from("exercise_logs").select("kcal_burned").eq("log_date", today),
    supabase.from("water_logs").select("amount_ml").eq("log_date", today),
    supabase.from("body_weights").select("log_date, weight_kg").order("log_date", { ascending: false }).limit(2),
    supabase
      .from("profiles")
      .select(
        "full_name, sex, birth_date, height_cm, activity_level, weekly_weight_change_kg, calorie_target_override, water_target_ml, goal_weight_kg",
      )
      .maybeSingle(),
    supabase.from("watchlist").select("id, symbol, name, asset_type").order("sort_order").limit(6),
  ]);

  // --- Tenggat terdekat dari semua modul ---
  const deadlines: DeadlineItem[] = [
    ...(tasksRes.data ?? []).map((t) => ({
      id: t.id,
      title: t.title,
      source: "Tugas" as const,
      dueAt: t.due_at,
      dueDate: toDateString(t.due_at ?? today),
      priority: t.priority,
      href: "/proyek",
    })),
    ...(assignmentsRes.data ?? []).map((a) => ({
      id: a.id,
      title: a.courses?.name ? `${a.title} · ${a.courses.name}` : a.title,
      source: "Kuliah" as const,
      dueAt: a.due_at,
      dueDate: toDateString(a.due_at ?? today),
      href: "/akademik",
    })),
    ...(papersDueRes.data ?? []).map((p) => ({
      id: p.id,
      title: p.title,
      source: "Paper" as const,
      dueAt: null,
      dueDate: p.target_date ?? today,
      href: "/riset",
    })),
  ]
    .sort((a, b) => (a.dueAt ?? `${a.dueDate}T23:59`).localeCompare(b.dueAt ?? `${b.dueDate}T23:59`))
    .slice(0, 8);

  // --- Agenda hari ini: acara + jadwal kuliah ---
  const agenda: AgendaItem[] = [
    ...(eventsRes.data ?? []).map((e) => ({
      id: e.id,
      title: e.title,
      startAt: e.start_at,
      endAt: e.end_at,
      allDay: e.all_day,
      color: e.color,
      kind: "event" as const,
      location: e.location,
    })),
    ...(coursesRes.data ?? [])
      .filter((c) => (!c.start_date || c.start_date <= today) && (!c.end_date || c.end_date >= today))
      .map((c) => ({
        id: c.id,
        title: c.name,
        startAt: c.start_time ? `${today}T${c.start_time}+07:00` : null,
        endAt: c.end_time ? `${today}T${c.end_time}+07:00` : null,
        allDay: !c.start_time,
        color: c.color,
        kind: "course" as const,
        location: c.room,
      })),
  ].sort((a, b) => (a.startAt ?? "").localeCompare(b.startAt ?? ""));

  // --- Habit ---
  const logs = new Map((habitLogsRes.data ?? []).map((l) => [l.habit_id, l.count]));
  const habitsToday = (habitsRes.data ?? []).filter((h) => h.frequency === "weekly" || h.days_of_week.includes(dow));
  const habits = habitsToday.map((h) => ({
    id: h.id,
    name: h.name,
    color: h.color,
    target: h.target_count,
    done: logs.get(h.id) ?? 0,
  }));

  // --- Status paper ---
  const paperCounts = new Map<string, number>();
  for (const p of papersRes.data ?? []) paperCounts.set(p.status, (paperCounts.get(p.status) ?? 0) + 1);

  // --- Kesehatan ---
  const sum = (arr: { [k: string]: number }[] | null, key: string) =>
    (arr ?? []).reduce((acc, row) => acc + Number(row[key] ?? 0), 0);
  const kcalIn = sum(mealsRes.data, "kcal");
  const kcalOut = sum(exerciseRes.data, "kcal_burned");
  const waterMl = sum(waterRes.data, "amount_ml");
  const [latestWeight, previousWeight] = weightsRes.data ?? [];
  const profile = profileRes.data;

  let kcalTarget: number | null = profile?.calorie_target_override ?? null;
  if (!kcalTarget && profile?.sex && profile.birth_date && profile.height_cm && latestWeight) {
    const bmr = bmrMifflinStJeor({
      sex: profile.sex as Sex,
      weightKg: Number(latestWeight.weight_kg),
      heightCm: Number(profile.height_cm),
      age: ageFromBirthDate(profile.birth_date, today),
    });
    kcalTarget = calorieTarget(
      tdee(bmr, profile.activity_level as ActivityLevel),
      Number(profile.weekly_weight_change_kg ?? 0),
      profile.sex as Sex,
    );
  }

  return {
    today,
    name: profile?.full_name ?? null,
    deadlines,
    overdueCount: overdueRes.count ?? 0,
    agenda,
    habits,
    papers: {
      total: papersRes.data?.length ?? 0,
      counts: Object.fromEntries(paperCounts) as Record<string, number>,
    },
    health: {
      kcalIn,
      kcalOut,
      kcalTarget,
      macros: {
        protein: sum(mealsRes.data, "protein_g"),
        carbs: sum(mealsRes.data, "carbs_g"),
        fat: sum(mealsRes.data, "fat_g"),
      },
      waterMl,
      waterTarget: profile?.water_target_ml ?? 2500,
      latestWeight: latestWeight ? { date: latestWeight.log_date, kg: Number(latestWeight.weight_kg) } : null,
      weightDelta:
        latestWeight && previousWeight ? Number(latestWeight.weight_kg) - Number(previousWeight.weight_kg) : null,
      goalWeight: profile?.goal_weight_kg ?? null,
      profileComplete: Boolean(profile?.sex && profile.birth_date && profile.height_cm),
    },
    watchlist: watchlistRes.data ?? [],
  };
}

export type TodaySummary = Awaited<ReturnType<typeof getTodaySummary>>;
