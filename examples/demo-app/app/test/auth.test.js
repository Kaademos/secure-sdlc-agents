import { test } from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword } from "../src/auth.js";

const FIXTURE_USER = { email: "test@example.com", password: "test-password-not-real" };

test("verifyPassword accepts the matching password", () => {
  const stored = hashPassword(FIXTURE_USER.password);
  assert.equal(verifyPassword(FIXTURE_USER.password, stored), true);
});

test("verifyPassword rejects a different password", () => {
  const stored = hashPassword(FIXTURE_USER.password);
  assert.equal(verifyPassword("something-else-entirely", stored), false);
});
