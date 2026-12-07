"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, requireUser } from "@/lib/supabase/server";

export type SettingsState = { ok?: boolean; error?: string };

const optionalNumber = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(String(v).replace(",", "."))),
    z.number().min(min).max(max).nullable(),
  );

const profileSchema = z.object({
  full_name: z
    .string()
    .trim()
    .max(120)
    .transform((v) => v || null),
  sex: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.enum(["male", "female"]).nullable()),
  birth_date: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.iso.date().nullable()),
  height_cm: optionalNumber(50, 260),
  activity_level: z.enum(["sedentary", "light", "moderate", "active", "very_active"]),
  goal_weight_kg: optionalNumber(20, 400),
  weekly_weight_change_kg: z.preprocess((v) => Number(v ?? 0), z.number().min(-1.5).max(1)),
  calorie_target_override: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Math.round(Number(v))),
    z.number().int().min(800).max(6000).nullable(),
  ),
  water_target_ml: z.preprocess((v) => Math.round(Number(v)), z.number().int().min(500).max(8000)),
  currency: z.enum(["IDR", "USD"]),
  weight_unit: z.enum(["kg", "lb"]),
  energy_unit: z.enum(["kcal", "kj"]),
  week_starts_on: z.preprocess((v) => Number(v), z.number().int().min(0).max(6)),
  pomodoro_work_min: z.preprocess((v) => Number(v), z.number().int().min(5).max(120)),
  pomodoro_break_min: z.preprocess((v) => Number(v), z.number().int().min(1).max(60)),
  reminder_hours_before: z.preprocess((v) => Number(v), z.number().int().min(1).max(168)),
});

export async function updateProfile(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: `Periksa kolom ${issue?.path.join(".") ?? ""}: ${issue?.message ?? "tidak valid"}` };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ ...parsed.data, email_reminders: formData.get("email_reminders") === "on" })
    .eq("id", user.id);
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return { ok: true };
}
