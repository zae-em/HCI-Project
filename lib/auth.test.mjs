import assert from "node:assert/strict";
import { test } from "node:test";
import { checkNewAccount, hashPassword, readSession, signSession, verifyPassword } from "./auth.ts";

test("hashes a password and only accepts the same one", async () => {
  const stored = await hashPassword("correct horse");
  assert.ok(stored.startsWith("scrypt$"));
  assert.equal(await verifyPassword("correct horse", stored), true);
  assert.equal(await verifyPassword("wrong horse", stored), false);
  assert.equal(await verifyPassword("anything", "not-a-hash"), false);
});

test("two hashes of the same password differ", async () => {
  assert.notEqual(await hashPassword("same"), await hashPassword("same"));
});

test("a signed session reads back, and a changed one does not", () => {
  const session = { uid: "u1", username: "demo", role: "member", household: "demo", exp: Date.now() + 60_000 };
  const token = signSession(session, "secret-secret-secret");
  assert.deepEqual(readSession(token, "secret-secret-secret"), session);
  assert.equal(readSession(token, "another-secret"), null);
  assert.equal(readSession(token.replace(/.$/, "x"), "secret-secret-secret"), null);
  assert.equal(readSession(undefined, "secret-secret-secret"), null);
});

test("an expired session is refused", () => {
  const token = signSession({ uid: "u1", username: "demo", role: "admin", household: "demo", exp: 1000 }, "s".repeat(20));
  assert.equal(readSession(token, "s".repeat(20), 2000), null);
});

test("lists every account problem at once", () => {
  assert.equal(checkNewAccount("ok_name", "longenough").length, 0);
  assert.equal(checkNewAccount("A", "short").length, 2);
});
