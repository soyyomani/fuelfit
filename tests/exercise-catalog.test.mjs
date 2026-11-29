import assert from "node:assert/strict";
import test from "node:test";
import { normalizeExerciseInfo } from "../src/exerciseCatalog.js";

test("normalizes the English exercise and credits its selected image", () => {
  const exercise = {
    id: 73,
    category: { name: "Chest" },
    translations: [
      { language: 1, name: "Press" },
      { language: 2, name: "Bench Press" }
    ],
    images: [
      { image: "https://wger.de/media/secondary.png", license: 2, license_author: "Contributor", is_main: false },
      { image: "https://wger.de/media/main.png", license: 1, license_author: "Main author", is_main: true }
    ]
  };

  assert.deepEqual(normalizeExerciseInfo(exercise, {
    1: { name: "CC-BY-SA 3", url: "https://creativecommons.org/licenses/by-sa/3.0/" }
  }), {
    catalogId: "73",
    name: "Bench Press",
    category: "Chest",
    imageUrl: "https://wger.de/media/main.png",
    imageAuthor: "Main author",
    licenseName: "CC-BY-SA 3",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    sourceUrl: "https://wger.de/api/v2/exerciseinfo/73/"
  });
});

test("rejects untrusted image URLs and exercises without an English name", () => {
  const exercise = {
    id: 90,
    category: { name: "Chest" },
    translations: [{ language: 1, name: "Press" }],
    images: [{ image: "https://example.com/image.jpg", license: 1, license_author: "Contributor" }]
  };
  assert.equal(normalizeExerciseInfo(exercise, {}), null);

  exercise.translations.push({ language: 2, name: "Press" });
  assert.equal(normalizeExerciseInfo(exercise, {}).imageUrl, null);
});
