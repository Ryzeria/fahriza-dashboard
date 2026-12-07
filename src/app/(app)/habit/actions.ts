"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, requireUser } from "@/lib/supabase/server";
import { emptyToNull, fail, zodMessage, type ActionResult } from "@/lib/actions";
import { todayJakarta } from "@/lib/date";

const habitSchema = z.object({
  name: z.string().trim().min(1, "Nama habit wajib diisi").max(120),
  description: z.preprocess(emptyToNull, z.string().trim().max(1000).nullable()),
  frequency: z.enum(["daily", "weekly"]),
  target_count: z.preprocess((v) => Number(v), z.number().int().min(1).max(50)),
  days_of_week: z.array(z.number().int().min(0).max(6)).min(1, "Pilih minimal satu hari"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  goal_id: z.preprocess((v) => (v === "none" ? null : emptyToNull(v)), z.uuid().nullable()),
  archived: z.boolean().default(false),
});

export type HabitInput = {
  name: string;
  description?: string | null;
  frequency: "daily" | "weekly";
  target_count: number | string;
  days_of_week: number[];
  color: string;
  goal_id?: string | null;
  archived?: boolean;
};

function refresh() {
  revalidatePath("/habit");
  revalidatePath("/");
  revalidatePath("/target");
}

export async function saveHabit(id: string | null, input: HabitInput): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  const parsed = habitSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("habits").update(parsed.data).eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true, data: { id } };
  }
  const { data: last } = await supabase
    .from("habits")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await supabase
    .from("habits")
    .insert({ ...parsed.data, sort_order: (last?.sort_order ?? 0) + 1 })
    .select("id")
    .single();
  if (error) return fail(error.message);
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function deleteHabit(id: string): Promise<ActionResult> {
  await requireUser();
  if (!z.uuid().safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("habits").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function setArchived(id: string, archived: boolean): Promise<ActionResult> {
  await requireUser();
  if (!z.uuid().safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("habits").update({ archived }).eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

const logSchema = z.object({
  habit_id: z.uuid(),
  log_date: z.iso.date(),
  count: z.number().int().min(0).max(100),
});

/** Menyetel jumlah pelaksanaan habit pada tanggal tertentu (0 = hapus log). */
export async function setHabitLog(input: z.input<typeof logSchema>): Promise<ActionResult> {
  await requireUser();
  const parsed = logSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  if (parsed.data.log_date > todayJakarta()) return fail("Tidak bisa mencatat habit untuk tanggal mendatang");
  const supabase = await createClient();
  if (parsed.data.count === 0) {
    const { error } = await supabase
      .from("habit_logs")
      .delete()
      .eq("habit_id", parsed.data.habit_id)
      .eq("log_date", parsed.data.log_date);
    if (error) return fail(error.message);
  } else {
    const { error } = await supabase.from("habit_logs").upsert(parsed.data, { onConflict: "habit_id,log_date" });
    if (error) return fail(error.message);
  }
  refresh();
  return { ok: true };
}
