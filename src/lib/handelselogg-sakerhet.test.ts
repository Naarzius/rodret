import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";

const base = readFileSync(new URL("../../drizzle/migrations/0052_administrative_handelselogg.sql", import.meta.url), "utf8");
const permissions = readFileSync(new URL("../../drizzle/migrations/0053_handelselogg_explicit_read_only_grants.sql", import.meta.url), "utf8");

test("Only administrators may read the event log", () => {
  assert.match(base, /FOR SELECT TO authenticated USING \(public\.has_role\(auth\.uid\(\), 'admin'\)\)/);
});
test("Application roles have explicit read-only access and anonymous access is revoked", () => {
  assert.match(permissions, /REVOKE ALL ON public\.handelselogg FROM PUBLIC, anon, authenticated, service_role/);
  assert.match(permissions, /GRANT SELECT ON public\.handelselogg TO authenticated, service_role/);
  assert.doesNotMatch(permissions, /GRANT (?:ALL|INSERT|UPDATE|DELETE).*ON public\.handelselogg/);
});
test("Audit has no cascading foreign key to the deleted source object", () => {
  const table = base.split("GRANT SELECT")[0];
  assert.match(table, /objekt_id text NOT NULL/);
  assert.doesNotMatch(table, /REFERENCES/i);
});
test("Real actor comes from verified authentication, not view-as context", () => {
  assert.match(base, /actor uuid := auth\.uid\(\)/);
  assert.match(base, /IF actor IS NOT NULL AND public\.has_role\(actor,'admin'\) THEN/);
  assert.doesNotMatch(base, /actor\s*:=.*(?:headers|view_id)/);
});
test("Role changes require administrator rights and cannot remove own admin role", () => {
  assert.match(base, /IF auth\.uid\(\) IS NULL OR NOT public\.has_role\(auth\.uid\(\),'admin'\) THEN RAISE EXCEPTION/);
  assert.match(base, /IF NOT _enabled AND _role='admin' AND _user_id=auth\.uid\(\) THEN RAISE EXCEPTION/);
});