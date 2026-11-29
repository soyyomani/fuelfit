import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);
const COOKIE_NAME = "fuelfit_session";
const SESSION_SECONDS = 10 * 60;
const SCRYPT_BYTES = 64;

function getSessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 characters.");
  }
  return secret;
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const derivedKey = await scryptAsync(password, salt, SCRYPT_BYTES, {
    N: 16_384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024
  });
  return `scrypt$${salt.toString("base64url")}$${Buffer.from(derivedKey).toString("base64url")}`;
}

export async function verifyPassword(password, storedHash) {
  const [algorithm, encodedSalt, encodedHash, extra] = String(storedHash || "").split("$");
  if (algorithm !== "scrypt" || !encodedSalt || !encodedHash || extra !== undefined) return false;
  const salt = Buffer.from(encodedSalt, "base64url");
  const expected = Buffer.from(encodedHash, "base64url");
  if (salt.length !== 16 || expected.length !== SCRYPT_BYTES) return false;
  const actual = Buffer.from(await scryptAsync(password, salt, SCRYPT_BYTES, {
    N: 16_384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024
  }));
  return timingSafeEqual(actual, expected);
}

export function createSessionCookie(userId) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({
    sub: String(userId),
    iat: issuedAt,
    exp: issuedAt + SESSION_SECONDS
  })).toString("base64url");
  const signature = createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
  const secure = process.env.CONTEXT === "dev" ? "" : "; Secure";
  return `${COOKIE_NAME}=${payload}.${signature}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_SECONDS}${secure}`;
}

export function clearSessionCookie() {
  const secure = process.env.CONTEXT === "dev" ? "" : "; Secure";
  return `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`;
}

export function readSession(request) {
  const cookieHeader = request.headers.get("cookie") || "";
  const cookie = cookieHeader.split(";").map(value => value.trim()).find(value => value.startsWith(`${COOKIE_NAME}=`));
  const token = cookie?.slice(COOKIE_NAME.length + 1);
  if (!token) return null;

  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const expected = createHmac("sha256", getSessionSecret()).update(payload).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (
      typeof session.sub !== "string" ||
      !Number.isInteger(session.iat) ||
      !Number.isInteger(session.exp) ||
      session.exp - session.iat !== SESSION_SECONDS ||
      session.exp <= Date.now() / 1000
    ) return null;
    return { userId: session.sub };
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}
