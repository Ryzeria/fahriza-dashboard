import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { addDays, todayJakarta } from "@/lib/date";
import {
  ageFromBirthDate,
  bmrMifflinStJeor,
  calorieTarget,
  macroTargets,
  tdee,
  type ActivityLevel,
  type Sex,
} from "@/lib/health/calculations";
import { HealthClient, type HealthTargets } from "./health-client";

export const metadata: Metadata = { title: "Diet & Olahraga" };

export default async function KesehatanPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const params = await searchParams;
  const today = todayJakarta();
  const date = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) && params.date <= today ? params.date : today;
  const since30 = addDays(date, -29);
  const since180 = addDays(today, -365);
  const supabase = await createClient();

  const [profile, meals, water, exercises, weights, meals30, exercise30, foods] = await Promise.all([
    supabase
      .from("profiles")
      .select("sex, birth_date, height_cm, activity_level, goal_weight_kg, weekly_weight_change_kg, calorie_target_override, water_target_ml")
      .maybeSingle(),
    supabase.from("meal_logs").select("*").eq("log_date", date).order("created_at"),
    supabase.from("water_logs").select("*").eq("log_date", date).order("logged_at"),
    supabase.from("exercise_logs").select("*").eq("log_date", date).order("created_at"),
    supabase.from("body_weights").select("*").gte("log_date", since180).order("log_date"),
    supabase.from("meal_logs").select("log_date, kcal").gte("log_date", since30).lte("log_date", date),
    supabase.from("exercise_logs").select("log_date, kcal_burned").gte("log_date", since30).lte("log_date", date),
    supabase.from("foods").select("*").order("favorite", { ascending: false }).order("updated_at", { ascending: false }).limit(10),
  ]);
  const err = [meals, water, exercises, weights, meals30, exercise30, foods].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);

  const p = profile.data;
  const weightList = weights.data ?? [];
  const latestWeight = [...weightList].reverse().find((w) => w.log_date <= date) ?? weightList.at(-1) ?? null;
  const missing: string[] = [];
  if (!p?.sex) missing.push("jenis kelamin");
  if (!p?.birth_date) missing.push("tanggal lahir");
  if (!p?.height_cm) missing.push("tinggi badan");
  if (!latestWeight) missing.push("berat badan");

  let targets: HealthTargets = {
    bmr: null,
    tdee: null,
    kcal: p?.calorie_target_override ?? null,
    macros: null,
    water: p?.water_target_ml ?? 2500,
    missing,
  };
  if (!missing.length && p && latestWeight) {
    const age = ageFromBirthDate(p.birth_date as string, today);
    const bmr = bmrMifflinStJeor({
      sex: p.sex as Sex,
      weightKg: Number(latestWeight.weight_kg),
      heightCm: Number(p.height_cm),
      age,
    });
    const t = tdee(bmr, p.activity_level as ActivityLevel);
    const kcal = p.calorie_target_override ?? calorieTarget(t, Number(p.weekly_weight_change_kg ?? 0), p.sex as Sex);
    targets = { ...targets, bmr: Math.round(bmr), tdee: Math.round(t), kcal, macros: macroTargets(kcal) };
  } else if (targets.kcal) {
    targets.macros = macroTargets(targets.kcal);
  }

  return (
    <HealthClient
      today={today}
      date={date}
      targets={targets}
      heightCm={p?.height_cm ? Number(p.height_cm) : null}
      goalWeightKg={p?.goal_weight_kg ? Number(p.goal_weight_kg) : null}
      meals={meals.data ?? []}
      water={water.data ?? []}
      exercises={exercises.data ?? []}
      weights={weightList}
      meals30={meals30.data ?? []}
      exercise30={exercise30.data ?? []}
      recentFoods={foods.data ?? []}
    />
  );
}
