import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { after, before, test } from "node:test";
import { createSessionCookie, hashPassword, readSession, verifyPassword } from "../netlify/functions/_shared/security.mjs";

const originalSecret = process.env.SESSION_SECRET;
const originalContext = process.env.CONTEXT;

before(() => {
  process.env.SESSION_SECRET = "test-only-session-secret-that-is-long-enough";
  process.env.CONTEXT = "dev";
});

after(() => {
  if (originalSecret === undefined) delete process.env.SESSION_SECRET;
  else process.env.SESSION_SECRET = originalSecret;
  if (originalContext === undefined) delete process.env.CONTEXT;
  else process.env.CONTEXT = originalContext;
});

test("password hashes verify without storing the original password", async () => {
  const password = "a-long-test-password";
  const hash = await hashPassword(password);

  assert.notEqual(hash, password);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword("a-different-password", hash), false);
});

test("session cookies are signed and tampering is rejected", () => {
  const rawCookie = createSessionCookie("507f1f77bcf86cd799439011");
  const cookie = rawCookie.split(";", 1)[0];
  const request = new Request("http://localhost", { headers: { cookie } });
  assert.deepEqual(readSession(request), { userId: "507f1f77bcf86cd799439011" });
  assert.match(rawCookie, /Max-Age=600/);

  const signedToken = cookie.slice(cookie.indexOf("=") + 1);
  const payload = JSON.parse(Buffer.from(signedToken.split(".")[0], "base64url").toString("utf8"));
  assert.equal(payload.exp - payload.iat, 600);

  const [name, tokenValue] = cookie.split("=");
  const [encodedPayload, signature] = tokenValue.split(".");
  const alteredSignature = `${signature[0] === "a" ? "b" : "a"}${signature.slice(1)}`;
  const alteredRequest = new Request("http://localhost", {
    headers: { cookie: `${name}=${encodedPayload}.${alteredSignature}` }
  });
  assert.equal(readSession(alteredRequest), null);
});

test("previous long-lived session cookies are rejected", () => {
  const oldPayload = Buffer.from(JSON.stringify({
    sub: "507f1f77bcf86cd799439011",
    exp: Math.floor(Date.now() / 1000) + 60 * 60
  })).toString("base64url");
  const signature = createHmac("sha256", process.env.SESSION_SECRET).update(oldPayload).digest("base64url");
  const request = new Request("http://localhost", {
    headers: { cookie: `fuelfit_session=${oldPayload}.${signature}` }
  });

  assert.equal(readSession(request), null);
});
