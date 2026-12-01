const round = value => Math.round((value + Number.EPSILON) * 10) / 10;

export function filterFoods(foods, category, query) {
  const search = query.trim().toLocaleLowerCase();
  return foods.filter(food => {
    const categoryMatches = category === "All"
      || category === "Indian" && food.indian
      || category === "Protein" && food.protein >= 5
      || category === "Calcium" && food.calcium >= 50
      || category === "Carbs" && food.carbs >= 15;
    return categoryMatches && food.name.toLocaleLowerCase().includes(search);
  });
}

export function scaleFoodNutrition(food, quantity) {
  const servings = Math.max(0.1, Number(quantity) || 1);
  return {
    kcal: round(food.kcal * servings),
    protein: round(food.protein * servings),
    carbs: round(food.carbs * servings),
    fat: round(food.fat * servings),
    calcium: round(food.calcium * servings)
  };
}
