import io
import json
import math
import re
import urllib.request
import zipfile
from pathlib import Path


SOURCE_URL = (
    "https://fdc.nal.usda.gov/fdc-datasets/"
    "FoodData_Central_survey_food_json_2024-10-31.zip"
)
SOURCE_PAGE = "https://fdc.nal.usda.gov/download-datasets.html"
OUTPUT = Path(__file__).resolve().parents[1] / "src" / "food-catalog.json"
TARGET_COUNT = 2000
NUTRIENTS = {
    1008: "kcal",
    1003: "protein",
    1005: "carbs",
    1004: "fat",
    1087: "calcium",
}
INDIAN_DISH_TERMS = (
    "idli", "dosa", "chapatti", "chappatti", "roti", "biryani", "sambar",
    "dal", "paneer", "paratha", "poha", "upma", "rajma", "chana", "khichdi",
    "korma", "tandoori", "uttapam", "vada", "naan", "pulao", "pakora",
    "samosa", "rasam", "chutney", "palak",
)
STAPLE_WEIGHTS = (
    ("rice", 100), ("lentil", 100), ("chickpea", 95), ("wheat", 95),
    ("bean", 90), ("yogurt", 90), ("curd", 90), ("milk", 85),
    ("egg", 85), ("chicken", 85), ("fish", 85), ("tofu", 80),
    ("vegetable", 80), ("fruit", 75), ("potato", 75), ("spinach", 75),
    ("tomato", 75), ("onion", 75), ("pea", 75), ("oat", 70),
    ("millet", 90), ("banana", 70), ("mango", 90), ("coconut", 90),
    ("peanut", 85), ("almond", 70), ("flour", 85), ("bread", 70),
    ("cheese", 70), ("nut", 70), ("oil", 65), ("grain", 75),
    ("corn", 60), ("pasta", 50),
)
EXCLUDED_TERMS = ("infant", "baby", "toddler", "formula", "supplement", "human milk")


def has_term(text, term):
    return re.search(r"(?<![a-z])" + re.escape(term) + r"(?![a-z])", text) is not None


def extract_food(food):
    name = food.get("description", "").strip()
    lowered_name = name.casefold()
    if not name or len(name) > 120 or any(term in lowered_name for term in EXCLUDED_TERMS):
        return None

    nutrients = {}
    for nutrient in food.get("foodNutrients", []):
        nutrient_id = nutrient.get("nutrient", {}).get("id")
        amount = nutrient.get("amount")
        if nutrient_id in NUTRIENTS and isinstance(amount, (int, float)):
            if math.isfinite(amount) and amount >= 0:
                nutrients[NUTRIENTS[nutrient_id]] = round(amount, 2)

    if len(nutrients) != len(NUTRIENTS):
        return None

    indian_score = sum(
        1000 for term in INDIAN_DISH_TERMS if has_term(lowered_name, term)
    )
    staple_score = max(
        (weight for term, weight in STAPLE_WEIGHTS if term in lowered_name),
        default=0,
    )
    if not indian_score and not staple_score:
        return None

    category = food.get("wweiaFoodCategory", {}).get(
        "wweiaFoodCategoryDescription", ""
    )
    return {
        "id": f"usda-{food['fdcId']}",
        "fdcId": food["fdcId"],
        "name": name,
        "serving": "100 g",
        **nutrients,
        "indian": bool(indian_score),
        "category": category,
        "source": "USDA FoodData Central",
        "_priority": (indian_score, staple_score),
    }


def main():
    request = urllib.request.Request(
        SOURCE_URL,
        headers={"User-Agent": "FuelFit food catalog builder"},
    )
    with urllib.request.urlopen(request, timeout=90) as response:
        archive_bytes = response.read()

    with zipfile.ZipFile(io.BytesIO(archive_bytes)) as archive:
        source_file = next(
            name for name in archive.namelist() if name.lower().endswith(".json")
        )
        survey_foods = json.load(archive.open(source_file))["SurveyFoods"]

    by_id = {}
    for food in survey_foods:
        item = extract_food(food)
        if item:
            by_id[item["id"]] = item

    items = sorted(
        by_id.values(),
        key=lambda item: (
            -item["_priority"][0],
            -item["_priority"][1],
            item["name"].casefold(),
            item["fdcId"],
        ),
    )
    if len(items) < TARGET_COUNT:
        raise RuntimeError(
            f"Expected at least {TARGET_COUNT} foods, found {len(items)}."
        )

    foods = []
    for item in items[:TARGET_COUNT]:
        item.pop("_priority")
        foods.append(item)

    result = {
        "source": "USDA FoodData Central, FNDDS 2021-2023 (October 2024 release)",
        "sourcePage": SOURCE_PAGE,
        "nutritionBasis": "USDA nutrient values per 100 g",
        "count": len(foods),
        "foods": foods,
    }
    OUTPUT.write_text(
        json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    indian_count = sum(food["indian"] for food in foods)
    print(f"Wrote {len(foods)} foods ({indian_count} India-specific entries) to {OUTPUT}")


if __name__ == "__main__":
    main()
