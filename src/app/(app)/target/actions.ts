"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, requireUser } from "@/lib/supabase/server";
import { emptyToNull, fail, zodMessage, type ActionResult } from "@/lib/actions";

const goalSchema = z.object({
  title: z.string().trim().min(1, "Judul target wajib diisi").max(200),
  description: z.preprocess(emptyToNull, z.string().trim().max(5000).nullable()),
  area: z.preprocess(emptyToNull, z.string().trim().max(60).nullable()),
  status: z.enum(["active", "paused", "achieved", "dropped"]),
  start_date: z.preprocess(emptyToNull, z.iso.date().nullable()),
  target_date: z.preprocess(emptyToNull, z.iso.date().nullable()),
  progress: z.preprocess((v) => Math.round(Number(v ?? 0)), z.number().int().min(0).max(100)),
});

export type GoalInput = {
  title: string;
  description?: string | null;
  area?: string | null;
  status: "active" | "paused" | "achieved" | "dropped";
  start_date?: string | null;
  target_date?: string | null;
  progress: number;
};

function refresh() {
  revalidatePath("/target");
  revalidatePath("/proyek");
  revalidatePath("/habit");
}

export async function saveGoal(id: string | null, input: GoalInput): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  if (parsed.data.start_date && parsed.data.target_date && parsed.data.target_date < parsed.data.start_date) {
    return fail("Target tanggal tidak boleh sebelum tanggal mulai");
  }
  const supabase = await createClient();
  if (id) {
    const { error } = await supabase.from("goals").update(parsed.data).eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true, data: { id } };
  }
  const { data, error } = await supabase.from("goals").insert(parsed.data).select("id").single();
  if (error) return fail(error.message);
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function deleteGoal(id: string): Promise<ActionResult> {
  await requireUser();
  if (!z.uuid().safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("goals").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}
