import { test } from "vitest";
import { strict as assert } from "node:assert";
import { initialScope, isNewScopeLogin } from "./scope-start";

test("Visa som Ajdin starts on Exempelområde A despite a saved company view", () => {
  assert.deepEqual(initialScope("c72d699d-10f1-5aa4-abbc-4b42ad0ecc18", { mode: "org" }, true), {
    mode: "enhet", enhetId: "c72d699d-10f1-5aa4-abbc-4b42ad0ecc18",
  });
});

test("Own account keeps a valid saved view", () => {
  assert.deepEqual(initialScope("exempelområde a", { mode: "org" }, false), { mode: "org" });
});

test("A user without a home unit falls back to the company view", () => {
  assert.deepEqual(initialScope(null, null, true), { mode: "org" });
});

test("New login starts Exempelperson A at his own unit despite previously browsing Upphandling", () => {
  assert.deepEqual(initialScope("ekonomi", { mode: "enhet", enhetId: "upphandling" }, false, true), { mode: "enhet", enhetId: "ekonomi" });
});

test("New login starts a sustainability strategist at home despite saved company scope", () => {
  assert.deepEqual(initialScope("strategens-enhet", { mode: "org" }, false, true), { mode: "enhet", enhetId: "strategens-enhet" });
});

test("Continued work and refresh retain the selected perspective", () => {
  assert.deepEqual(initialScope("ekonomi", { mode: "enhet", enhetId: "upphandling" }, false, false), { mode: "enhet", enhetId: "upphandling" });
});

test("Only a different sign-in or an uninitialized browser starts a new scope session", () => {
  assert.equal(isNewScopeLogin("user:login-2", "user:login-1"), true);
  assert.equal(isNewScopeLogin("user:login-2", null), true);
  assert.equal(isNewScopeLogin("user:login-2", "user:login-2"), false);
});