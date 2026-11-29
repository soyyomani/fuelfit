import assert from "node:assert/strict";
import test from "node:test";
import { calculateNutritionTargets } from "../src/nutrition.js";

test("calculates adult maintenance calories and nutrition targets", () => {
  assert.deepEqual(
    calculateNutritionTargets({
      age: 30,
      formulaSex: "female",
      activityLevel: "moderatelyActive",
      weight: 70,
      height: 165,
      goal: "Weight maintenance"
    }),
    {
      calories: 2201,
      protein: 56,
      carbs: 357,
      fat: 61,
      calcium: 1000
    }
  );
});

test("applies goal adjustments and age-dependent calcium targets", () => {
  const targets = calculateNutritionTargets({
    age: 60,
    formulaSex: "female",
    activityLevel: "lightlyActive",
    weight: 70,
    height: 165,
    goal: "Fat loss + muscle gain"
  });

  assert.equal(targets.calcium, 1200);
  assert.ok(targets.calories < 1800);
});

test("rejects incomplete or out-of-range adult calculator inputs", () => {
  assert.throws(
    () => calculateNutritionTargets({
      age: 17,
      formulaSex: "average",
      activityLevel: "moderatelyActive",
      weight: 70,
      height: 165,
      goal: "Weight maintenance"
    }),
    /age from 18 to 100/
  );

  assert.throws(
    () => calculateNutritionTargets({
      age: 30,
      formulaSex: "average",
      activityLevel: "",
      weight: 70,
      height: 165,
      goal: "Weight maintenance"
    }),
    /activity level/
  );
});
