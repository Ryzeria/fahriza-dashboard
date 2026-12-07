/**
 * Normalisasi data makanan dari USDA FoodData Central dan Open Food Facts
 * ke satu bentuk nilai gizi per 100 g.
 */

export type Per100 = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  sugar: number | null;
  sodiumMg: number | null;
};

export type FoodCandidate = {
  source: "usda" | "off";
  externalId: string;
  name: string;
  brand: string | null;
  servingSizeG: number;
  servingLabel: string | null;
  per100: Per100;
};

export type UsdaNutrient = { nutrientId?: number; nutrientNumber?: string; unitName?: string; value?: number };
export type UsdaFood = {
  fdcId: number;
  description?: string;
  dataType?: string;
  brandOwner?: string;
  brandName?: string;
  servingSize?: number;
  servingSizeUnit?: string;
  householdServingFullText?: string;
  foodNutrients?: UsdaNutrient[];
};

const r1 = (n: number) => Math.round(n * 10) / 10;

function usdaValue(list: UsdaNutrient[], numbers: string[]): { value: number; unit: string } | null {
  for (const num of numbers) {
    const n = list.find((x) => x.nutrientNumber === num && typeof x.value === "number");
    if (n) return { value: n.value as number, unit: (n.unitName ?? "").toUpperCase() };
  }
  return null;
}

function titleCase(s: string): string {
  // Deskripsi USDA Branded ditulis kapital semua; ubah ke huruf kapital di awal kata.
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s,(-])(\p{L})/gu, (_, p, c) => p + c.toUpperCase());
}

export function fromUsdaFood(f: UsdaFood): FoodCandidate | null {
  const list = f.foodNutrients ?? [];
  const energy = usdaValue(list, ["208", "958", "957"]);
  const kj = usdaValue(list, ["268"]);
  const kcal = energy ? (energy.unit === "KJ" ? energy.value / 4.184 : energy.value) : kj ? kj.value / 4.184 : null;
  if (!f.description || kcal == null) return null;
  const v = (nums: string[]) => usdaValue(list, nums)?.value ?? null;
  const branded = f.dataType === "Branded";
  const unit = (f.servingSizeUnit ?? "").toLowerCase();
  const serving = branded && f.servingSize && (unit === "g" || unit === "grm" || unit === "ml" || unit === "mlt") ? f.servingSize : 100;
  return {
    source: "usda",
    externalId: String(f.fdcId),
    name: titleCase(f.description),
    brand: f.brandName || f.brandOwner || (branded ? null : `USDA ${f.dataType ?? ""}`.trim()),
    servingSizeG: r1(serving),
    servingLabel: branded ? (f.householdServingFullText ?? null) : null,
    per100: {
      kcal: r1(kcal),
      protein: r1(v(["203"]) ?? 0),
      carbs: r1(v(["205"]) ?? 0),
      fat: r1(v(["204"]) ?? 0),
      fiber: v(["291"]),
      sugar: v(["269", "2000"]),
      sodiumMg: v(["307"]),
    },
  };
}

export type OffProduct = {
  code?: string;
  product_name?: string;
  product_name_id?: string;
  product_name_en?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
};

function num(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export function fromOffProduct(p: OffProduct): FoodCandidate | null {
  const name = (p.product_name_id || p.product_name || p.product_name_en || "").trim();
  const n = p.nutriments ?? {};
  const kcal = num(n["energy-kcal_100g"]) ?? (num(n["energy_100g"]) != null ? (num(n["energy_100g"]) as number) / 4.184 : null);
  if (!name || !p.code || kcal == null) return null;
  const serving = num(p.serving_quantity);
  const sodium = num(n["sodium_100g"]);
  return {
    source: "off",
    externalId: p.code,
    name,
    brand: p.brands?.split(",")[0]?.trim() || null,
    servingSizeG: serving && serving > 0 ? r1(serving) : 100,
    servingLabel: p.serving_size?.trim() || null,
    per100: {
      kcal: r1(kcal),
      protein: r1(num(n["proteins_100g"]) ?? 0),
      carbs: r1(num(n["carbohydrates_100g"]) ?? 0),
      fat: r1(num(n["fat_100g"]) ?? 0),
      fiber: num(n["fiber_100g"]),
      sugar: num(n["sugars_100g"]),
      sodiumMg: sodium != null ? r1(sodium * 1000) : null,
    },
  };
}

/** Barcode EAN/UPC: 8 sampai 14 digit. */
export function looksLikeBarcode(q: string): boolean {
  return /^\d{8,14}$/.test(q.trim());
}

/**
 * Daftar aktivitas dengan nilai MET dari Compendium of Physical Activities.
 * Nilai bisa diubah saat mencatat bila intensitasnya berbeda.
 */
export const MET_ACTIVITIES: { name: string; met: number }[] = [
  { name: "Jalan santai (4 km/jam)", met: 3.0 },
  { name: "Jalan cepat (5,6 km/jam)", met: 4.3 },
  { name: "Lari (8 km/jam)", met: 8.3 },
  { name: "Lari (9,7 km/jam)", met: 9.8 },
  { name: "Lari (11,3 km/jam)", met: 11.0 },
  { name: "Bersepeda santai (<16 km/jam)", met: 4.0 },
  { name: "Bersepeda sedang (19-22 km/jam)", met: 8.0 },
  { name: "Renang gaya bebas, sedang", met: 5.8 },
  { name: "Angkat beban, sedang", met: 3.5 },
  { name: "Angkat beban, berat", met: 6.0 },
  { name: "Yoga (hatha)", met: 2.5 },
  { name: "Senam aerobik", met: 7.3 },
  { name: "Lompat tali, sedang", met: 11.8 },
  { name: "Badminton (rekreasi)", met: 5.5 },
  { name: "Sepak bola / futsal (rekreasi)", met: 7.0 },
  { name: "Basket (rekreasi)", met: 6.5 },
  { name: "Hiking", met: 6.0 },
  { name: "Naik tangga", met: 4.0 },
  { name: "Bersih-bersih rumah", met: 3.3 },
];

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;
export type MealType = (typeof MEAL_TYPES)[number];
export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: "Sarapan",
  lunch: "Makan siang",
  dinner: "Makan malam",
  snack: "Camilan",
};

/** Jenis makan default berdasarkan jam WIB. */
export function defaultMealType(hour: number): MealType {
  if (hour < 10) return "breakfast";
  if (hour < 15) return "lunch";
  if (hour < 21) return "dinner";
  return "snack";
}

/** Menjumlahkan nilai gizi log makan. */
export function sumMeals(rows: { kcal: number | string; protein_g: number | string; carbs_g: number | string; fat_g: number | string }[]) {
  const t = rows.reduce(
    (a, r) => ({
      kcal: a.kcal + Number(r.kcal),
      protein: a.protein + Number(r.protein_g),
      carbs: a.carbs + Number(r.carbs_g),
      fat: a.fat + Number(r.fat_g),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
  return { kcal: Math.round(t.kcal), protein: r1(t.protein), carbs: r1(t.carbs), fat: r1(t.fat) };
}
