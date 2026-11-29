const ACTIVITY_MULTIPLIERS = Object.freeze({
  sedentary: 1.2,
  lightlyActive: 1.375,
  moderatelyActive: 1.55,
  veryActive: 1.725,
  extraActive: 1.9
});

const GOAL_ADJUSTMENTS = Object.freeze({
  "Fat loss + muscle gain": -0.15,
  "Muscle gain + strength": 0.1,
  "General fitness": 0,
  "Weight maintenance": 0
});

function calciumTarget(age, formulaSex) {
  if (age <= 18) return 1300;
  if (age <= 50) return 1000;
  if (age <= 70) {
    if (formulaSex === "female") return 1200;
    if (formulaSex === "average") return 1100;
    return 1000;
  }
  return 1200;
}

export function calculateNutritionTargets({ age, formulaSex, activityLevel, weight, height, goal }) {
  const parsedAge = Number(age);
  const parsedWeight = Number(weight);
  const parsedHeight = Number(height);
  const sexCoefficients = { female: -161, male: 5, average: -78 };
  const activityMultiplier = Object.hasOwn(ACTIVITY_MULTIPLIERS, activityLevel)
    ? ACTIVITY_MULTIPLIERS[activityLevel]
    : undefined;

  if (!Number.isInteger(parsedAge) || parsedAge < 18 || parsedAge > 100) {
    throw new RangeError("Enter an age from 18 to 100 to calculate adult targets.");
  }
  if (!Number.isFinite(parsedWeight) || parsedWeight < 20 || parsedWeight > 500) {
    throw new RangeError("Enter a weight from 20 to 500 kg.");
  }
  if (!Number.isFinite(parsedHeight) || parsedHeight < 100 || parsedHeight > 250) {
    throw new RangeError("Enter a height from 100 to 250 cm.");
  }
  if (!Object.hasOwn(sexCoefficients, formulaSex)) {
    throw new RangeError("Choose a formula input or the average estimate.");
  }
  if (!Number.isFinite(activityMultiplier)) {
    throw new RangeError("Choose an activity level to calculate targets.");
  }

  const restingEnergy = 10 * parsedWeight + 6.25 * parsedHeight - 5 * parsedAge + sexCoefficients[formulaSex];
  const maintenanceCalories = Math.max(1000, restingEnergy * activityMultiplier);
  const calories = Math.max(
    1000,
    Math.round(maintenanceCalories * (1 + (GOAL_ADJUSTMENTS[goal] ?? 0)))
  );
  const proteinFactor = goal === "Muscle gain + strength" || goal === "Fat loss + muscle gain" ? 1.6 : 0.8;
  const protein = Math.round(Math.min(parsedWeight * proteinFactor, calories * 0.25 / 4));
  const fat = Math.round(calories * 0.25 / 9);
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));

  return {
    calories,
    protein,
    carbs,
    fat,
    calcium: calciumTarget(parsedAge, formulaSex)
  };
}
