import assert from "node:assert/strict";
import test from "node:test";
import { isValidLogs } from "../netlify/functions/data.mjs";

const dayLog = {
  meals: [],
  water: 0,
  workout: true,
  notes: ""
};

test("keeps existing daily workout flags valid without gym details", () => {
  assert.equal(isValidLogs({ "2026-11-29": dayLog }), true);
});

test("accepts workout sessions with exercise, set, rep, and load details", () => {
  assert.equal(isValidLogs({
    "2026-11-29": {
      ...dayLog,
      gymWorkout: {
        type: "Strength training",
        duration: 45,
        exercises: [{ id: "squat-1", name: "Squat", sets: 4, reps: 8, weight: 60 }],
        notes: "Felt strong"
      }
    }
  }), true);
});

test("validates catalog image URLs and attribution metadata", () => {
  const gymWorkout = {
    type: "Strength training",
    duration: 45,
    exercises: [{
      id: "session-exercise-1",
      catalogId: "73",
      name: "Bench Press",
      muscleGroup: "Chest",
      sets: 4,
      reps: 8,
      weight: 60,
      imageUrl: "https://wger.de/media/exercise-images/192/Bench-press-1.png",
      imageAuthor: "Everkinetic",
      licenseName: "CC-BY-SA 3",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/deed.en",
      sourceUrl: "https://wger.de/api/v2/exerciseinfo/73/"
    }],
    notes: ""
  };
  assert.equal(isValidLogs({ "2026-11-29": { ...dayLog, gymWorkout } }), true);
  assert.equal(isValidLogs({
    "2026-11-29": {
      ...dayLog,
      gymWorkout: {
        ...gymWorkout,
        exercises: [{ ...gymWorkout.exercises[0], imageUrl: "https://example.com/image.jpg" }]
      }
    }
  }), false);
});

test("rejects malformed workout types and exercise values", () => {
  assert.equal(isValidLogs({
    "2026-11-29": {
      ...dayLog,
      gymWorkout: {
        type: "Invalid",
        duration: 45,
        exercises: [{ id: "squat-1", name: "Squat", sets: 4, reps: 8, weight: 60 }],
        notes: ""
      }
    }
  }), false);

  assert.equal(isValidLogs({
    "2026-11-29": {
      ...dayLog,
      gymWorkout: {
        type: "Strength training",
        duration: 45,
        exercises: [{ id: "squat-1", name: "Squat", sets: 0, reps: 8, weight: 60 }],
        notes: ""
      }
    }
  }), false);

  assert.equal(isValidLogs({
    "2026-11-29": {
      ...dayLog,
      gymWorkout: {
        type: "Strength training",
        duration: 45,
        exercises: Array.from({ length: 51 }, (_, index) => ({
          id: `exercise-${index}`,
          name: "Exercise",
          sets: 3,
          reps: 10,
          weight: 0
        })),
        notes: ""
      }
    }
  }), false);
});
