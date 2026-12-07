"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { emptyToNull, fail, zodMessage, type ActionResult } from "@/lib/actions";
import { createClient, requireUser } from "@/lib/supabase/server";
import type { Row } from "@/lib/supabase/types";
import { exerciseCalories, nutrientsForQuantity } from "@/lib/health/calculations";
import { MEAL_TYPES, looksLikeBarcode, type FoodCandidate } from "@/lib/health/food-parsing";
import { offByBarcode, searchOff, searchUsda } from "@/lib/health/sources";

type Food = Row<"foods">;

const uuid = z.uuid("ID tidak valid");
const date = z.iso.date("Tanggal tidak valid");
const positive = (max: number, msg: string) =>
  z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number({ error: msg }).positive(msg).max(max));
const nonNeg = (max: number) =>
  z.preprocess((v) => (v === "" || v == null ? 0 : Number(v)), z.number().min(0).max(max));
const optionalNonNeg = (max: number) =>
  z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().min(0).max(max).nullable());

function refresh() {
  revalidatePath("/kesehatan");
  revalidatePath("/");
}

// ---------------------------------------------------------------------------
// Pencarian makanan
// ---------------------------------------------------------------------------
export async function searchLocalFoods(query: string): Promise<ActionResult<Food[]>> {
  await requireUser();
  const q = query.trim();
  const supabase = await createClient();
  let req = supabase.from("foods").select("*");
  if (q.length >= 2) req = req.ilike("name", `%${q.replace(/[%_,()]/g, " ")}%`);
  const { data, error } = await req
    .order("favorite", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(q.length >= 2 ? 15 : 10);
  if (error) return fail(error.message);
  return { ok: true, data: data ?? [] };
}

export type OnlineFoodResult = { results: FoodCandidate[]; notices: string[] };

/** USDA dan Open Food Facts sekaligus (cache dulu). Barcode langsung ke Open Food Facts. */
export async function searchFoodsOnline(query: string): Promise<ActionResult<OnlineFoodResult>> {
  await requireUser();
  const q = query.trim();
  if (q.length < 3) return fail("Ketik minimal 3 huruf");
  const notices: string[] = [];
  if (looksLikeBarcode(q)) {
    const out = await offByBarcode(q);
    if (!out.ok) return fail(out.error);
    if (out.notice) notices.push(out.notice);
    return { ok: true, data: { results: out.data ? [out.data] : [], notices } };
  }
  const [usda, off] = await Promise.all([searchUsda(q), searchOff(q)]);
  const results: FoodCandidate[] = [];
  for (const [label, out] of [
    ["USDA", usda],
    ["Open Food Facts", off],
  ] as const) {
    if (out.ok) {
      results.push(...out.data);
      if (out.notice) notices.push(`${label}: ${out.notice}`);
    } else notices.push(`${label}: ${out.error}`);
  }
  return { ok: true, data: { results, notices } };
}

/** Simpan makanan dari API ke tabel foods (atau perbarui bila sudah ada). */
async function upsertExternalFood(c: FoodCandidate): Promise<{ id: string } | { error: string }> {
  const supabase = await createClient();
  const row = {
    name: c.name.slice(0, 300),
    brand: c.brand?.slice(0, 200) ?? null,
    source: c.source,
    external_id: c.externalId,
    serving_size_g: c.servingSizeG,
    serving_label: c.servingLabel?.slice(0, 100) ?? null,
    kcal_per_100g: c.per100.kcal,
    protein_per_100g: c.per100.protein,
    carbs_per_100g: c.per100.carbs,
    fat_per_100g: c.per100.fat,
    fiber_per_100g: c.per100.fiber,
    sugar_per_100g: c.per100.sugar,
    sodium_mg_per_100g: c.per100.sodiumMg,
  };
  const { data: existing } = await supabase
    .from("foods")
    .select("id")
    .eq("source", c.source)
    .eq("external_id", c.externalId)
    .maybeSingle();
  if (existing) {
    const { error } = await supabase.from("foods").update(row).eq("id", existing.id);
    return error ? { error: error.message } : { id: existing.id };
  }
  const { data, error } = await supabase.from("foods").insert(row).select("id").single();
  return error ? { error: error.message } : { id: data.id };
}

const candidateSchema = z.object({
  source: z.enum(["usda", "off"]),
  externalId: z.string().min(1).max(64),
  name: z.string().min(1).max(500),
  brand: z.string().max(300).nullable(),
  servingSizeG: z.number().positive().max(5000),
  servingLabel: z.string().max(300).nullable(),
  per100: z.object({
    kcal: z.number().min(0).max(1000),
    protein: z.number().min(0).max(100),
    carbs: z.number().min(0).max(100),
    fat: z.number().min(0).max(100),
    fiber: z.number().min(0).max(100).nullable(),
    sugar: z.number().min(0).max(100).nullable(),
    sodiumMg: z.number().min(0).max(100000).nullable(),
  }),
});

const logSchema = z.object({
  log_date: date,
  meal_type: z.enum(MEAL_TYPES),
  quantity_g: positive(5000, "Jumlah gram harus lebih dari 0"),
});

/** Catat makanan: dari makanan lokal (foodId) atau dari hasil pencarian API (candidate). */
export async function logMeal(
  source: { foodId: string } | { candidate: FoodCandidate },
  input: z.input<typeof logSchema>,
): Promise<ActionResult> {
  await requireUser();
  const parsed = logSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();

  let foodId: string;
  if ("candidate" in source) {
    const c = candidateSchema.safeParse(source.candidate);
    if (!c.success) return fail("Data makanan dari API tidak valid");
    const saved = await upsertExternalFood(c.data);
    if ("error" in saved) return fail(saved.error);
    foodId = saved.id;
  } else {
    if (!uuid.safeParse(source.foodId).success) return fail("ID makanan tidak valid");
    foodId = source.foodId;
  }
  const { data: food, error: foodError } = await supabase.from("foods").select("*").eq("id", foodId).single();
  if (foodError) return fail(foodError.message);

  const n = nutrientsForQuantity(
    {
      kcal: Number(food.kcal_per_100g),
      protein: Number(food.protein_per_100g),
      carbs: Number(food.carbs_per_100g),
      fat: Number(food.fat_per_100g),
    },
    parsed.data.quantity_g,
  );
  const { error } = await supabase.from("meal_logs").insert({
    food_id: food.id,
    log_date: parsed.data.log_date,
    meal_type: parsed.data.meal_type,
    food_name: food.brand ? `${food.name} (${food.brand})` : food.name,
    quantity_g: parsed.data.quantity_g,
    kcal: n.kcal,
    protein_g: n.protein,
    carbs_g: n.carbs,
    fat_g: n.fat,
  });
  if (error) return fail(error.message);
  // Menandai makanan sebagai baru dipakai agar muncul di daftar terakhir.
  await supabase.from("foods").update({ updated_at: new Date().toISOString() }).eq("id", food.id);
  refresh();
  return { ok: true };
}

export async function updateMeal(
  id: string,
  input: { quantity_g: number | string; meal_type: string },
): Promise<ActionResult> {
  await requireUser();
  const parsed = z
    .object({ id: uuid, meal_type: z.enum(MEAL_TYPES), quantity_g: positive(5000, "Jumlah gram harus lebih dari 0") })
    .safeParse({ id, ...input });
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { data: meal, error: readError } = await supabase.from("meal_logs").select("*").eq("id", id).single();
  if (readError) return fail(readError.message);
  const f = parsed.data.quantity_g / Number(meal.quantity_g);
  const r1 = (v: number | string) => Math.round(Number(v) * f * 10) / 10;
  const { error } = await supabase
    .from("meal_logs")
    .update({
      meal_type: parsed.data.meal_type,
      quantity_g: parsed.data.quantity_g,
      kcal: r1(meal.kcal),
      protein_g: r1(meal.protein_g),
      carbs_g: r1(meal.carbs_g),
      fat_g: r1(meal.fat_g),
    })
    .eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function deleteMeal(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("meal_logs").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

const customFoodSchema = z.object({
  name: z.string().trim().min(1, "Nama makanan wajib diisi").max(300),
  brand: z.preprocess(emptyToNull, z.string().trim().max(200).nullable()),
  serving_size_g: positive(5000, "Takaran saji harus lebih dari 0"),
  serving_label: z.preprocess(emptyToNull, z.string().trim().max(100).nullable()),
  kcal_per_100g: nonNeg(1000),
  protein_per_100g: nonNeg(100),
  carbs_per_100g: nonNeg(100),
  fat_per_100g: nonNeg(100),
  fiber_per_100g: optionalNonNeg(100),
  sugar_per_100g: optionalNonNeg(100),
  sodium_mg_per_100g: optionalNonNeg(100000),
});

export async function saveCustomFood(id: string | null, input: z.input<typeof customFoodSchema>): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  const parsed = customFoodSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  if (id) {
    if (!uuid.safeParse(id).success) return fail("ID tidak valid");
    const { error } = await supabase.from("foods").update(parsed.data).eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true, data: { id } };
  }
  const { data, error } = await supabase
    .from("foods")
    .insert({ ...parsed.data, source: "custom" })
    .select("id")
    .single();
  if (error) return fail(error.message);
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function toggleFavorite(id: string, favorite: boolean): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("foods").update({ favorite }).eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function deleteFood(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("foods").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Air minum
// ---------------------------------------------------------------------------
export async function addWater(logDate: string, amountMl: number): Promise<ActionResult> {
  await requireUser();
  const parsed = z
    .object({ logDate: date, amountMl: z.number().int().min(1).max(5000) })
    .safeParse({ logDate, amountMl });
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.from("water_logs").insert({ log_date: logDate, amount_ml: amountMl });
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function deleteWater(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("water_logs").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Olahraga
// ---------------------------------------------------------------------------
const exerciseSchema = z.object({
  log_date: date,
  activity: z.string().trim().min(1, "Nama aktivitas wajib diisi").max(200),
  met: positive(25, "MET harus lebih dari 0"),
  duration_min: positive(1440, "Durasi harus lebih dari 0"),
  notes: z.preprocess(emptyToNull, z.string().trim().max(2000).nullable()),
});

export async function saveExercise(id: string | null, input: z.input<typeof exerciseSchema>): Promise<ActionResult> {
  await requireUser();
  const parsed = exerciseSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { data: w } = await supabase
    .from("body_weights")
    .select("weight_kg")
    .lte("log_date", parsed.data.log_date)
    .order("log_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data: anyW } = w
    ? { data: w }
    : await supabase.from("body_weights").select("weight_kg").order("log_date").limit(1).maybeSingle();
  if (!anyW) return fail("Catat berat badan terlebih dahulu agar kalori olahraga bisa dihitung");
  const weight = Number(anyW.weight_kg);
  const row = {
    ...parsed.data,
    weight_kg: weight,
    kcal_burned: Math.round(exerciseCalories(parsed.data.met, weight, parsed.data.duration_min) * 10) / 10,
  };
  if (id) {
    if (!uuid.safeParse(id).success) return fail("ID tidak valid");
    const { error } = await supabase.from("exercise_logs").update(row).eq("id", id);
    if (error) return fail(error.message);
  } else {
    const { error } = await supabase.from("exercise_logs").insert(row);
    if (error) return fail(error.message);
  }
  refresh();
  return { ok: true };
}

export async function deleteExercise(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("exercise_logs").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Berat badan
// ---------------------------------------------------------------------------
const weightSchema = z.object({
  log_date: date,
  weight_kg: positive(500, "Berat harus lebih dari 0"),
  body_fat_pct: optionalNonNeg(80),
  note: z.preprocess(emptyToNull, z.string().trim().max(500).nullable()),
});

export async function saveWeight(input: z.input<typeof weightSchema>): Promise<ActionResult> {
  await requireUser();
  const parsed = weightSchema.safeParse(input);
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.from("body_weights").upsert(parsed.data, { onConflict: "user_id,log_date" });
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function deleteWeight(id: string): Promise<ActionResult> {
  await requireUser();
  if (!uuid.safeParse(id).success) return fail("ID tidak valid");
  const supabase = await createClient();
  const { error } = await supabase.from("body_weights").delete().eq("id", id);
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}
