import { getUsersCollection } from "./_shared/mongo.mjs";
import { jsonResponse, readJsonBody } from "./_shared/http.mjs";
import {
  clearSessionCookie,
  createSessionCookie,
  hashPassword,
  readSession,
  verifyPassword
} from "./_shared/security.mjs";
import { ObjectId } from "mongodb";

const usernamePattern = /^[a-zA-Z0-9._-]{3,32}$/;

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

  try {
    const url = new URL(request.url);

    if (request.method === "GET" && url.searchParams.get("action") === "me") {
      const session = readSession(request);
      if (!session || !ObjectId.isValid(session.userId)) {
        return jsonResponse({ error: "Please sign in." }, 401, { "Set-Cookie": clearSessionCookie() });
      }
      const users = await getUsersCollection();
      const user = await users.findOne(
        { _id: new ObjectId(session.userId) },
        { projection: { username: 1 } }
      );
      if (!user) return jsonResponse({ error: "Please sign in again." }, 401, { "Set-Cookie": clearSessionCookie() });
      return jsonResponse(
        { user: { username: user.username } },
        200,
        { "Set-Cookie": createSessionCookie(user._id) }
      );
    }

    if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);
    const body = await readJsonBody(request, 8_192);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonResponse({ error: "Request body must be valid JSON." }, 400);
    }

    if (body.action === "logout") {
      return jsonResponse({ signedOut: true }, 200, { "Set-Cookie": clearSessionCookie() });
    }

    const username = typeof body.username === "string" ? body.username.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!usernamePattern.test(username)) {
      return jsonResponse({ error: "Username must be 3–32 characters: letters, numbers, dots, underscores or hyphens." }, 400);
    }
    if (password.length < 10 || password.length > 128) {
      return jsonResponse({ error: "Password must be between 10 and 128 characters." }, 400);
    }

    const usernameNormalized = username.toLowerCase();
    const users = await getUsersCollection();
    if (body.action === "register") {
      const existing = await users.findOne({ usernameNormalized }, { projection: { _id: 1 } });
      if (existing) return jsonResponse({ error: "That username is already registered. Try signing in instead." }, 409);

      const user = {
        username,
        usernameNormalized,
        passwordHash: await hashPassword(password),
        createdAt: new Date(),
        updatedAt: new Date(),
        profile: null,
        logs: {},
        expenses: []
      };
      try {
        const result = await users.insertOne(user);
        return jsonResponse(
          { user: { username: user.username } },
          201,
          { "Set-Cookie": createSessionCookie(result.insertedId) }
        );
      } catch (error) {
        if (error?.code === 11_000) {
          return jsonResponse({ error: "That username is already registered. Try signing in instead." }, 409);
        }
        throw error;
      }
    }

    if (body.action === "login") {
      const user = await users.findOne({ usernameNormalized });
      if (!user || !(await verifyPassword(password, user.passwordHash))) {
        return jsonResponse({ error: "Username or password is incorrect." }, 401);
      }
      return jsonResponse(
        { user: { username: user.username } },
        200,
        { "Set-Cookie": createSessionCookie(user._id) }
      );
    }

    return jsonResponse({ error: "Unknown authentication action." }, 400);
  } catch (error) {
    console.error("FuelFit authentication request failed.", error);
    return jsonResponse({ error: "Authentication service is temporarily unavailable." }, 500);
  }
};
