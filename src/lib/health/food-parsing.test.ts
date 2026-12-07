import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultMealType, fromOffProduct, fromUsdaFood, looksLikeBarcode, sumMeals } from "./food-parsing";

test("USDA: nilai per 100 g dari nomor nutrien, energi kJ dikonversi", () => {
  const f = fromUsdaFood({
    fdcId: 1750340,
    description: "Rice, white, cooked",
    dataType: "SR Legacy",
    foodNutrients: [
      { nutrientNumber: "208", unitName: "KCAL", value: 130 },
      { nutrientNumber: "203", unitName: "G", value: 2.69 },
      { nutrientNumber: "205", unitName: "G", value: 28.2 },
      { nutrientNumber: "204", unitName: "G", value: 0.28 },
      { nutrientNumber: "307", unitName: "MG", value: 1 },
    ],
  });
  assert.equal(f?.per100.kcal, 130);
  assert.equal(f?.per100.protein, 2.7);
  assert.equal(f?.servingSizeG, 100);
  assert.equal(f?.brand, "USDA SR Legacy");
  const kj = fromUsdaFood({ fdcId: 1, description: "X", foodNutrients: [{ nutrientNumber: "268", unitName: "KJ", value: 418.4 }] });
  assert.equal(kj?.per100.kcal, 100);
  assert.equal(fromUsdaFood({ fdcId: 2, description: "No energy", foodNutrients: [] }), null);
});

test("USDA Branded: takaran saji dan nama kapital dirapikan", () => {
  const f = fromUsdaFood({
    fdcId: 99,
    description: "GREEK YOGURT, PLAIN",
    dataType: "Branded",
    brandOwner: "Acme",
    servingSize: 170,
    servingSizeUnit: "g",
    householdServingFullText: "1 container",
    foodNutrients: [{ nutrientNumber: "208", unitName: "KCAL", value: 59 }],
  });
  assert.equal(f?.name, "Greek Yogurt, Plain");
  assert.equal(f?.servingSizeG, 170);
  assert.equal(f?.servingLabel, "1 container");
});

test("Open Food Facts: natrium g ke mg, energi kJ ke kkal, tanpa nama ditolak", () => {
  const f = fromOffProduct({
    code: "8992388101015",
    product_name: "Mi instan goreng",
    brands: "Indomie, Indofood",
    serving_quantity: "85",
    serving_size: "85 g",
    nutriments: { "energy_100g": 1966, proteins_100g: 8.2, carbohydrates_100g: 61, fat_100g: 20, sodium_100g: 0.94 },
  });
  assert.equal(f?.per100.kcal, 469.9);
  assert.equal(f?.per100.sodiumMg, 940);
  assert.equal(f?.brand, "Indomie");
  assert.equal(f?.servingSizeG, 85);
  assert.equal(fromOffProduct({ code: "1", nutriments: { "energy-kcal_100g": 1 } }), null);
});

test("Barcode, jenis makan default, dan total gizi", () => {
  assert.equal(looksLikeBarcode("8992388101015"), true);
  assert.equal(looksLikeBarcode("nasi"), false);
  assert.equal(defaultMealType(7), "breakfast");
  assert.equal(defaultMealType(12), "lunch");
  assert.equal(defaultMealType(19), "dinner");
  assert.equal(defaultMealType(22), "snack");
  assert.deepEqual(sumMeals([
    { kcal: "130.5", protein_g: 2.7, carbs_g: 28.2, fat_g: 0.3 },
    { kcal: 200, protein_g: "10", carbs_g: 5, fat_g: 15.25 },
  ]), { kcal: 331, protein: 12.7, carbs: 33.2, fat: 15.6 });
});
