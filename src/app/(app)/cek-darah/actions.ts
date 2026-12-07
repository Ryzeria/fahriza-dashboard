"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { emptyToNull, fail, zodMessage, type ActionResult } from "@/lib/actions";
import { createClient, requireUser } from "@/lib/supabase/server";

const schema = z
  .object({
    kind: z.enum(["glucose", "cholesterol", "uric_acid"]),
    glucose_context: z.preprocess(emptyToNull, z.enum(["fasting", "random", "post_meal_2h"]).nullable()),
    value_mg_dl: z.preprocess((v) => (v === "" || v == null ? undefined : Number(String(v).replace(",", "."))), z.number({ error: "Nilai wajib diisi" }).positive("Nilai harus lebih dari 0").max(1999)),
    measured_at: z.iso.datetime({ offset: true, error: "Tanggal dan jam tidak valid" }),
    notes: z.preprocess(emptyToNull, z.string().trim().max(1000).nullable()),
  })
  .transform((d) => ({ ...d, glucose_context: d.kind === "glucose" ? (d.glucose_context ?? "random") : null }));

export type CheckInput = z.input<typeof schema>;

function refresh() {
  revalidatePath("/cek-darah");
  revalidatePath("/");
}

export async function saveCheck(id: string | null, input: CheckInput): Promise<ActionResult> {
  await requireUser();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  if (new Date(parsed.data.measured_at).getTime() > Date.now() + 5 * 60_000) return fail("Waktu pengukuran tidak boleh di masa depan");
  const supabase = await createClient();
  const { error } = id ? await supabase.from("health_checks").update(parsed.data).eq("id", id) : await supabase.from("health_checks").insert(parsed.data);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function deleteCheck(id: string): Promise<ActionResult> {
  await requireUser();
  if (!z.uuid().safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("health_checks").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}
