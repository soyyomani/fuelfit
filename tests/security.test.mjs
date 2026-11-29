import assert from "node:assert/strict";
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
  const cookie = createSessionCookie("507f1f77bcf86cd799439011").split(";", 1)[0];
  const request = new Request("http://localhost", { headers: { cookie } });
  assert.deepEqual(readSession(request), { userId: "507f1f77bcf86cd799439011" });

  const [name, token] = cookie.split("=");
  const [payload, signature] = token.split(".");
  const alteredSignature = `${signature[0] === "a" ? "b" : "a"}${signature.slice(1)}`;
  const alteredRequest = new Request("http://localhost", {
    headers: { cookie: `${name}=${payload}.${alteredSignature}` }
  });
  assert.equal(readSession(alteredRequest), null);
});
