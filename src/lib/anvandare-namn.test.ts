import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";

const sql = readFileSync(new URL("../../drizzle/migrations/0056_admin_andra_profilnamn.sql", import.meta.url), "utf8");

test("Namnändringar kräver inloggad administratör även vid direkt databasåtkomst", () => {
  assert.match(sql, /IF auth\.uid\(\) IS NULL OR NOT public\.has_role\(auth\.uid\(\), 'admin'::public\.app_role\) THEN\s+RAISE EXCEPTION/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.admin_andra_profilnamn\(uuid, text\) FROM PUBLIC, anon/);
});

test("Namnändringen ändrar bara namnet på vald profil, inte e-post eller behörigheter", () => {
  const update = sql.match(/UPDATE\s+public\.profiles\s+SET\s+([\s\S]+?)\s+WHERE\s+([\s\S]+?);/);
  assert.ok(update);
  assert.equal(update[1], "namn = btrim(_namn)");
  assert.equal(update[2], "id = _user_id");
  assert.doesNotMatch(sql, /UPDATE\s+(?:auth\.users|public\.user_roles|public\.enhet_behorighet)/);
});