import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { filterFoods, scaleFoodNutrition } from "../src/foodUtils.js";

const catalog = JSON.parse(
  readFileSync(new URL("../src/food-catalog.json", import.meta.url), "utf8")
);

test("bundles 2,000 complete USDA foods with unique IDs", () => {
  assert.equal(catalog.count, 2000);
  assert.equal(catalog.foods.length, 2000);
  assert.equal(new Set(catalog.foods.map(food => food.id)).size, 2000);
  assert.ok(catalog.foods.every(food => !/baby|toddler|infant/i.test(food.name)));

  for (const food of catalog.foods) {
    for (const nutrient of ["kcal", "protein", "carbs", "fat", "calcium"]) {
      assert.ok(Number.isFinite(food[nutrient]), `${food.name} is missing ${nutrient}`);
    }
    assert.equal(food.source, "USDA FoodData Central");
    assert.equal(food.serving, "100 g");
  }
});

test("finds Indian foods and applies the Indian filter", () => {
  const idli = filterFoods(catalog.foods, "Indian", " IDLI ");
  assert.equal(idli.length, 1);
  assert.equal(idli[0].name, "Idli");
  assert.equal(idli[0].kcal, 128);
  assert.equal(idli[0].protein, 6.36);
});

test("scales all logged nutrients by fractional servings", () => {
  assert.deepEqual(
    scaleFoodNutrition(
      { kcal: 128, protein: 6.36, carbs: 24.98, fat: 0.35, calcium: 10 },
      1.5
    ),
    { kcal: 192, protein: 9.5, carbs: 37.5, fat: 0.5, calcium: 15 }
  );
});
