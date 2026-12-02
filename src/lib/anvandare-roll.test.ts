import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { z } from "zod";

test("Hållbarhetsansvarig accepteras när admin tilldelar en systemroll", () => {
  const source = readFileSync(new URL("./anvandare.functions.ts", import.meta.url), "utf8");
  const values = source.match(/role: z\.enum\((\[[^\]]+\])\)/)?.[1];
  if (!values) throw new Error("Rollvalideringen saknas");
  const schema = z.enum(JSON.parse(values) as [string, ...string[]]);
  assert.equal(schema.parse("hallbarhet_ansvarig"), "hallbarhet_ansvarig");
  assert.equal(schema.safeParse("okand_roll").success, false);
});