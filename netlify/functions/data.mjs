import { ObjectId } from "mongodb";
import { jsonResponse, readJsonBody } from "./_shared/http.mjs";
import { getUsersCollection } from "./_shared/mongo.mjs";
import { clearSessionCookie, createSessionCookie, readSession } from "./_shared/security.mjs";

const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value, maximumLength) => typeof value === "string" && value.length <= maximumLength;
const isAmount = value => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1_000_000;
const PAYMENT_METHODS = new Set(["Google Pay", "PhonePe", "iMobile Pay", "Paytm", "Cash", "Card", "Bank transfer", "Other"]);

function isDateKey(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isValidProfile(profile) {
  if (!isRecord(profile)) return false;
  if (!isText(profile.firstName ?? "", 60) || !isText(profile.lastName ?? "", 60) || !isText(profile.goal, 100)) return false;
  if (profile.name !== undefined && !isText(profile.name, 80)) return false;
  if (profile.age !== undefined && profile.age !== "" && (!Number.isInteger(profile.age) || profile.age < 18 || profile.age > 100)) return false;
  if (profile.formulaSex !== undefined && !["female", "male", "average"].includes(profile.formulaSex)) return false;
  if (profile.activityLevel !== undefined && profile.activityLevel !== "" &&
    !["sedentary", "lightlyActive", "moderatelyActive", "veryActive", "extraActive"].includes(profile.activityLevel)) return false;
  return ["weight", "height", "calories", "protein", "carbs", "fat", "calcium"].every(key => isAmount(profile[key]));
}

function isValidFood(food) {
  if (!isRecord(food)) return false;
  if (!isText(food.id, 100) || !isText(food.name, 120) || !isText(food.serving, 100)) return false;
  if (!["Breakfast", "Lunch", "Dinner", "Snacks"].includes(food.meal)) return false;
  if (food.groupId !== undefined && !isText(food.groupId, 100)) return false;
  if (food.groupName !== undefined && !isText(food.groupName, 120)) return false;
  if (!isAmount(food.qty) || food.qty === 0) return false;
  return ["kcal", "protein", "carbs", "fat", "calcium"].every(key => isAmount(food[key]));
}

function isValidLogs(logs) {
  if (!isRecord(logs) || Object.keys(logs).length > 3_650) return false;
  return Object.entries(logs).every(([date, day]) =>
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    isRecord(day) &&
    Array.isArray(day.meals) &&
    day.meals.length <= 250 &&
    day.meals.every(isValidFood) &&
    Number.isInteger(day.water) &&
    day.water >= 0 &&
    day.water <= 100 &&
    typeof day.workout === "boolean" &&
    isText(day.notes, 2_000)
  );
}

function isValidExpense(expense) {
  return isRecord(expense) &&
    isText(expense.id, 100) && expense.id.length > 0 &&
    isDateKey(expense.date) &&
    isText(expense.title, 120) && expense.title.trim().length > 0 &&
    isAmount(expense.amount) && expense.amount > 0 &&
    PAYMENT_METHODS.has(expense.paymentMethod) &&
    isText(expense.note, 500);
}

function isValidExpenses(expenses) {
  return Array.isArray(expenses) && expenses.length <= 5_000 && expenses.every(isValidExpense);
}

function configurationError() {
  if (!process.env.MONGODB_URI) return "Set MONGODB_URI in your deployment environment variables.";
  if (!process.env.SESSION_SECRET || Buffer.byteLength(process.env.SESSION_SECRET) < 32) {
    return "Set SESSION_SECRET to a random value at least 32 characters long.";
  }
  return null;
}

export default async (request) => {
  const configError = configurationError();
  if (configError) return jsonResponse({ error: `Backend setup required. ${configError}` }, 503);

  if (request.method !== "GET" && request.method !== "PUT") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }
  const session = readSession(request);
  if (!session || !ObjectId.isValid(session.userId)) {
    return jsonResponse({ error: "Please sign in." }, 401, { "Set-Cookie": clearSessionCookie() });
  }

  try {
    const users = await getUsersCollection();
    const userId = new ObjectId(session.userId);

    if (request.method === "GET") {
      const user = await users.findOne(
        { _id: userId },
        { projection: { profile: 1, logs: 1, expenses: 1 } }
      );
      if (!user) return jsonResponse({ error: "Account not found. Please sign in again." }, 401, { "Set-Cookie": clearSessionCookie() });
      return jsonResponse(
        { profile: user.profile || null, logs: user.logs || {}, expenses: user.expenses || [] },
        200,
        { "Set-Cookie": createSessionCookie(session.userId) }
      );
    }

    const body = await readJsonBody(request);
    if (
      !isRecord(body) ||
      !isValidProfile(body.profile) ||
      !isValidLogs(body.logs) ||
      !isValidExpenses(body.expenses) ||
      Buffer.byteLength(JSON.stringify(body)) > 1_000_000
    ) {
      return jsonResponse({ error: "Profile, diary, or expense data is invalid or too large to save." }, 400);
    }

    const result = await users.updateOne(
      { _id: userId },
      { $set: { profile: body.profile, logs: body.logs, expenses: body.expenses, updatedAt: new Date() } }
    );
    if (!result.matchedCount) return jsonResponse({ error: "Account not found. Please sign in again." }, 401, { "Set-Cookie": clearSessionCookie() });
    return jsonResponse({ saved: true }, 200, { "Set-Cookie": createSessionCookie(session.userId) });
  } catch (error) {
    console.error("FuelFit data request failed.", error);
    return jsonResponse({ error: "Cloud data service is temporarily unavailable." }, 500);
  }
};
